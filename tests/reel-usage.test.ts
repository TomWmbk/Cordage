import assert from 'node:assert/strict'
import test from 'node:test'
import { allReels, formatReels, reelUsage, type StockReference, type UsageJob } from '../lib/reel-usage.ts'
import { DEFAULT_LENGTHS } from '../lib/string-lengths.ts'

const now = new Date('2026-12-29T10:00:00Z')
const job: UsageJob = {
    createdAt: '2026-12-01T12:00:00Z', price: 20, dueCents: 0, cost: 0, materialCost: 4, isDone: true, isPaid: true, isReturned: true, customerId: 1, customerName: 'Alice Martin', sport: 'Tennis',
    stringName: 'Luxilon Alu Power', stringSource: 'shop', stringReferenceId: 1, reelPurchaseId: 11, reelCm: 1_200, crossReelPurchaseId: null, crossReelCm: null,
}
const reel = (id: number, lengthCm: number, remainingCm: number, createdAt = '2026-10-01T00:00:00.000Z') => ({ id, purchaseCents: 6_000, lengthCm, remainingCm, createdAt })
const references: StockReference[] = [
    { id: 1, name: 'Luxilon Alu Power', sport: 'Tennis', isInStock: true, jobsPerReel: null, purchases: [reel(11, 20_000, 17_000), reel(12, 10_000, 10_000)] },
    { id: 2, name: 'Yonex BG65', sport: 'Badminton', isInStock: true, jobsPerReel: 20, purchases: [] },
]
const usage = (jobs: UsageJob[], period: '1m' | '6m' | '12m' | 'all' | number = 'all') => reelUsage(jobs, references, DEFAULT_LENGTHS, { period }, now)

test('usage adds up the metres really cut, as a share of the reel they came from', () => {
    const result = usage([job, { ...job, reelPurchaseId: 12, reelCm: 1_000 }])
    assert.deepEqual([result.poses, result.cm, result.estimatedCm], [2, 2_200, 0])
    assert.equal(result.reels.toFixed(3), '0.160')
    assert.deepEqual(result.rows.map(({ name, poses, cm }) => [name, poses, cm]), [['Luxilon Alu Power', 2, 2_200], ['Yonex BG65', 0, 0]])
})

test('only finished rackets strung with the workshop reels consume string', () => {
    assert.equal(usage([{ ...job, isDone: false, reelCm: null }, { ...job, stringSource: 'player', reelCm: null }]).cm, 0)
})

test('a hybrid is one racket but consumes both strings', () => {
    const hybrid = { ...job, reelCm: 650, crossStringSource: 'shop', crossStringName: 'Yonex BG65', crossStringReferenceId: 2, crossReelCm: 550 }
    const result = usage([hybrid])
    assert.deepEqual([result.poses, result.cm], [1, 1_200])
    assert.deepEqual(result.rows.map(({ name, poses, cm }) => [name, poses, cm]), [['Luxilon Alu Power', 1, 650], ['Yonex BG65', 1, 550]])
    // La moitié joueur ne sort pas du stock.
    assert.equal(usage([{ ...hybrid, crossStringSource: 'player', crossReelCm: null }]).cm, 650)
})

test('rackets strung before metre tracking use the length set for their sport', () => {
    const old = { ...job, sport: 'Badminton', stringName: 'Yonex BG65', stringReferenceId: null, reelPurchaseId: null, reelCm: null }
    const result = usage([old, { ...old, stringReferenceId: 2 }])
    assert.deepEqual([result.cm, result.estimatedCm, result.rows.filter(({ cm }) => cm > 0).length], [2_000, 2_000, 1])
    // 20 poses de 10 m par bobine : deux poses en font un dixième.
    assert.equal(result.reels, 0.1)
    assert.equal(usage([{ ...old, stringName: 'Inconnu' }]).reels, 0.05)
})

test('usage follows the period and splits it by day, month or year without losing metres', () => {
    const jobs = [job, { ...job, createdAt: '2026-08-15T00:00:00Z' }, { ...job, createdAt: '2025-03-01T00:00:00Z' }, { ...job, createdAt: '2023-03-01T00:00:00Z' }]
    assert.deepEqual((['1m', '6m', '12m', 'all', 2025] as const).map((period) => usage(jobs, period).poses), [1, 2, 2, 4, 1])
    for (const [period, unit] of [['1m', 'day'], ['6m', 'month'], [2026, 'month'], ['all', 'year']] as const) {
        const result = usage(jobs, period)
        assert.equal(result.unit, unit)
        assert.equal(result.timeline.reduce((sum, point) => sum + point.cm, 0), result.cm)
    }
})

test('every reel is listed with its rackets: open first, then new, then finished', () => {
    const stock = [{ ...references[0], purchases: [reel(10, 20_000, 1_100), ...references[0].purchases] }]
    const list = allReels([job, { ...job, crossReelPurchaseId: 11 }, { ...job, reelPurchaseId: 10 }], stock, DEFAULT_LENGTHS)
    assert.deepEqual(list.map(({ id, status, poses }) => [id, status, poses]), [[11, 'open', 2], [12, 'new', 0], [10, 'finished', 1]])
})

test('a reel count is written with one decimal and never rounds a use down to nothing', () => {
    assert.deepEqual([0, 0.01, 0.26, 3, 12.34].map(formatReels), ['0', '0,1', '0,3', '3', '12,3'])
})

test('every string of the workshop is listed, even unused ones, within the chosen sport', () => {
    const names = (filter: Parameters<typeof reelUsage>[3], list = references) => reelUsage([job], list, DEFAULT_LENGTHS, filter, now).rows.map(({ name }) => name)
    assert.deepEqual(names({ period: 2020 }), ['Luxilon Alu Power', 'Yonex BG65'])
    assert.deepEqual(names({ period: 'all', sport: 'Badminton' }), ['Yonex BG65'])
    // Retiré de la vente : seulement s'il a servi sur la période.
    const retired = references.map((reference) => ({ ...reference, isInStock: false }))
    assert.deepEqual(names({ period: 'all' }, retired), ['Luxilon Alu Power'])
})

test('string rows and reels know their customers; a hybrid of one string counts once', () => {
    const twice = { ...job, customerId: 2, customerName: 'Karim Benali', reelCm: 650, crossStringSource: 'shop', crossStringName: 'Luxilon Alu Power', crossStringReferenceId: 1, crossReelCm: 550, crossReelPurchaseId: 12 }
    const jobs = [job, job, twice, { ...job, isDone: false, reelPurchaseId: null, reelCm: null }]
    const served = (customers: { name: string; volume: number }[]) => customers.map(({ name, volume }) => `${name} ${volume}`)
    assert.deepEqual(usage(jobs).rows.map(({ poses, customers }) => [poses, served(customers)]), [[3, ['Alice Martin 2', 'Karim Benali 1']], [0, []]])
    assert.deepEqual(allReels(jobs, references, DEFAULT_LENGTHS).map(({ id, customers }) => [id, served(customers)]), [[11, ['Alice Martin 2', 'Karim Benali 1']], [12, ['Karim Benali 1']]])
})
