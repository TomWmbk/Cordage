import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import { PrismaClient } from '@prisma/client'

import { claimStockAlert, consumeReel, loadLengths, resetStockAlert, restoreReels } from '../lib/reel-inventory.ts'
import { DEFAULT_LENGTHS, cutsFor, formatMetres, parseLengthsInput, poseLength, smallestCut } from '../lib/string-lengths.ts'

const folder = mkdtempSync(join(tmpdir(), 'cordage-'))
const file = join(folder, 'test.db')
const sqliteModule = 'node:sqlite'
const { DatabaseSync } = await import(sqliteModule) as { DatabaseSync: new (path: string) => { exec(sql: string): void; close(): void } }
const setup = new DatabaseSync(file)
const migrations = new URL('../prisma/migrations/', import.meta.url)
for (const name of readdirSync(migrations).filter((entry) => /^\d/.test(entry)).sort()) setup.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), 'utf8'))
setup.close()
const db = new PrismaClient({ datasourceUrl: `file:${file}` })
after(async () => {
    await db.$disconnect()
    rmSync(folder, { recursive: true })
})

const user = await db.user.create({ data: { username: 'tom', password: 'x' } })

async function reference(sport: string | null, reels: [lengthCm: number, remainingCm: number][], data = {}) {
    const created = await db.stringReference.create({ data: { userId: user.id, brand: 'Yonex', model: 'BG65', price: 8, sport, ...data } })
    for (const [lengthCm, remainingCm] of reels) await db.reelPurchase.create({ data: { stringReferenceId: created.id, purchaseCents: 6000, lengthCm, remainingCm } })
    return created.id
}
const remaining = async (id: number) => (await db.reelPurchase.findMany({ where: { stringReferenceId: id }, orderBy: { id: 'asc' } })).map((reel) => reel.remainingCm)

test('a racket takes its sport length off the reel, never a whole reel', async () => {
    const id = await reference('Badminton', [[20_000, 20_000]])
    const cuts = cutsFor(await loadLengths(db, user.id), 'Badminton', false)
    const consumed = await consumeReel(db, user.id, id, cuts.mainsCm)
    assert.deepEqual(await remaining(id), [19_000])
    assert.equal(consumed?.materialCost, 3)
})

test('a hybrid takes mains from one reel and crosses from the other, and gives both back', async () => {
    const [mains, crosses] = [await reference('Tennis', [[20_000, 20_000]]), await reference('Tennis', [[20_000, 20_000]])]
    const cuts = cutsFor(DEFAULT_LENGTHS, 'Tennis', true)
    const first = await consumeReel(db, user.id, mains, cuts.mainsCm)
    const second = await consumeReel(db, user.id, crosses, cuts.crossesCm)
    assert.deepEqual([await remaining(mains), await remaining(crosses)], [[19_350], [19_450]])

    await restoreReels(db, { reelPurchaseId: first!.reelPurchaseId, reelCm: first!.cutCm, crossReelPurchaseId: second!.reelPurchaseId, crossReelCm: second!.cutCm })
    assert.deepEqual([await remaining(mains), await remaining(crosses)], [[20_000], [20_000]])
})

test('a reel end too short is skipped, and the error says what is missing', async () => {
    const id = await reference('Tennis', [[20_000, 800], [20_000, 1_500]])
    await consumeReel(db, user.id, id, 1_200)
    assert.deepEqual(await remaining(id), [800, 300])
    await assert.rejects(consumeReel(db, user.id, id, 1_200), /il faut 12 m et il reste 8 m/)
    assert.equal(await consumeReel(db, user.id, await reference('Tennis', []), 1_200), null)
    assert.equal(await consumeReel(db, user.id + 1, id, 100), null)
})

test('giving metres back never exceeds a reel corrected in the meantime', async () => {
    const id = await reference('Tennis', [[20_000, 1_200]])
    const consumed = await consumeReel(db, user.id, id, 1_200)
    await db.reelPurchase.update({ where: { id: consumed!.reelPurchaseId }, data: { lengthCm: 1_000 } })
    await restoreReels(db, { reelPurchaseId: consumed!.reelPurchaseId, reelCm: 1_200, crossReelPurchaseId: null, crossReelCm: null })
    assert.deepEqual(await remaining(id), [1_000])
})

test('the low stock alert is claimed once, below five poses of the reference sport', async () => {
    const enough = await reference('Badminton', [[20_000, 5_000]], { lowStockEmail: true })
    assert.equal(await claimStockAlert(db, enough), null)
    // 50 m : cinq poses de badminton, quatre de tennis.
    const low = await reference('Tennis', [[20_000, 5_000]], { lowStockEmail: true })
    assert.equal((await claimStockAlert(db, low))?.poses, 4)
    assert.equal(await claimStockAlert(db, low), null)
})

test('the alert follows the stringer threshold, or the one set on the reel', async () => {
    const other = await db.user.create({ data: { username: 'lea', password: 'x', lowStockPoses: 10 } })
    const reels = [[20_000, 9_000]] as [number, number][]
    const inherits = await reference('Badminton', reels, { lowStockEmail: true, userId: other.id })
    assert.deepEqual([(await claimStockAlert(db, inherits))?.poses, await claimStockAlert(db, inherits)], [9, null])
    const own = await reference('Badminton', reels, { lowStockEmail: true, userId: other.id, lowStockPoses: 3 })
    assert.equal(await claimStockAlert(db, own), null)

    // Un seuil abaissé sous le stock restant réarme l'alerte.
    await db.stringReference.update({ where: { id: inherits }, data: { lowStockPoses: 2 } })
    await resetStockAlert(db, inherits)
    assert.equal((await db.stringReference.findUniqueOrThrow({ where: { id: inherits } })).lowStockNotifiedAt, null)
})

test('lengths are set per sport, in metres, and each stringer keeps their own', async () => {
    const data = new FormData()
    for (const sport of ['Tennis', 'Badminton', 'Squash']) for (const [part, value] of [['full', '11,5'], ['mains', '6'], ['crosses', '5.5']]) data.set(`${sport}_${part}`, value)
    const parsed = parseLengthsInput(data)
    assert.deepEqual(parsed.ok && parsed.data.Tennis, { fullCm: 1_150, mainsCm: 600, crossesCm: 550 })
    for (const wrong of ['', '0', '31', '-2', 'abc']) {
        data.set('Squash_mains', wrong)
        assert.deepEqual(parseLengthsInput(data), { ok: false, error: 'Squash : indiquez trois longueurs entre 1 et 30 m' }, wrong)
    }

    await db.stringingLength.create({ data: { userId: user.id, sport: 'Tennis', fullCm: 1_100, mainsCm: 600, crossesCm: 500 } })
    const mine = await loadLengths(db, user.id)
    assert.equal(mine.Tennis.fullCm, 1_100)
    assert.equal(mine.Badminton.fullCm, 1_000)
    assert.equal((await loadLengths(db, user.id + 1)).Tennis.fullCm, 1_200)
    assert.equal(poseLength(mine, null), 1_100)
    assert.equal(smallestCut(mine), 500)
    assert.equal(formatMetres(1_150), '11,5 m')
})
