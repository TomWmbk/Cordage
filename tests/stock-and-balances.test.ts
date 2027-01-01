import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCents, settleJobs, customerBalance, customerBalances } from '../lib/customer-balance.ts'
import { activityStats, jobState } from '../lib/activity-stats.ts'
import { lowStock, parseReelInput, parseStockAlertsInput, stockLevel, summarizeReels } from '../lib/reel-stock.ts'
import { DEFAULT_LENGTHS } from '../lib/string-lengths.ts'

test('une bobine se saisit en mètres, neuve ou entamée', () => {
    const data = new FormData()
    data.set('purchasePrice', '57,50')
    data.set('length', '200')
    assert.deepEqual(parseReelInput(data), { purchaseCents: 5750, lengthCm: 20_000, remainingCm: 20_000 })
    data.set('remainingLength', '81,5')
    assert.deepEqual(parseReelInput(data), { purchaseCents: 5750, lengthCm: 20_000, remainingCm: 8_150 })
    data.set('remainingLength', '0')
    assert.equal(parseReelInput(data)?.remainingCm, 0)
    data.set('remainingLength', '201')
    assert.equal(parseReelInput(data), null)
    data.set('remainingLength', '')
    data.set('length', '')
    assert.equal(parseReelInput(data), null)
})

test('le stock cumule les mètres, sans raccorder deux fins de bobine', () => {
    const summary = summarizeReels([
        { lengthCm: 20_000, remainingCm: 800, purchaseCents: 6000 },
        { lengthCm: 10_000, remainingCm: 2_900, purchaseCents: 3000 },
    ], 1_000)
    assert.equal(summary.remainingCm, 3_700)
    assert.equal(summary.poses, 2)
    assert.equal(summary.costPerPose, 3)
    assert.equal(summarizeReels([], 1_000).remainingCm, null)
})

test('le niveau suit le seuil choisi, et un stock vide reste toujours en rouge', () => {
    assert.deepEqual([0, 4, 5, 12, 13, 19].map((poses) => stockLevel(poses, 5)), ['low', 'low', 'warning', 'warning', 'good', 'good'])
    assert.deepEqual([9, 10, 18].map((poses) => stockLevel(poses, 10)), ['low', 'warning', 'good'])
    assert.deepEqual([0, 1].map((poses) => stockLevel(poses, 0)), ['low', 'warning'])
})

test('les cordages sous leur seuil sortent du plus urgent au moins urgent', () => {
    const reference = (id: number, remainingCm: number, data = {}) => ({ id, brand: 'Yonex', model: `BG${id}`, gauge: null, sport: 'Badminton', isInStock: true, lowStockPoses: null as number | null, purchases: [{ remainingCm }], ...data })
    const references = [
        reference(1, 4_000),
        reference(2, 6_000),
        reference(3, 6_000, { lowStockPoses: 8 }),
        reference(4, 1_000, { lowStockPoses: 0 }),
        reference(5, 0),
        reference(6, 0, { isInStock: false }),
        reference(7, 0, { purchases: [] }),
    ]
    assert.deepEqual(lowStock(references, 5, DEFAULT_LENGTHS).map(({ id, poses, threshold }) => [id, poses, threshold]), [[5, 0, 5], [1, 4, 5], [3, 6, 8]])
    assert.deepEqual(lowStock(references, 0, DEFAULT_LENGTHS).map(({ id }) => id), [3])
})

test('les seuils d’alerte se règlent en général et par cordage', () => {
    const data = new FormData()
    data.set('lowStockPoses', '8')
    data.set('threshold_1', '')
    data.set('threshold_2', '3')
    data.set('email_2', 'on')
    data.set('threshold_99', '4')
    assert.deepEqual(parseStockAlertsInput(data, [1, 2, 3]), { ok: true, data: { lowStockPoses: 8, references: [
        { id: 1, lowStockPoses: null, lowStockEmail: false },
        { id: 2, lowStockPoses: 3, lowStockEmail: true },
    ] } })
    for (const wrong of ['-1', '101', '2.5', 'abc']) {
        data.set('threshold_2', wrong)
        assert.equal(parseStockAlertsInput(data, [1, 2]).ok, false, wrong)
    }
    data.set('threshold_2', '')
    data.set('lowStockPoses', '')
    assert.equal(parseStockAlertsInput(data, [1, 2]).ok, false)
})

const settled = (jobs: Parameters<typeof settleJobs>[0]) => settleJobs(jobs).map(({ dueCents, creditCents, isPaid }) => [dueCents, creditCents, isPaid])

test('20 € reçus pour une pose à 13 € règlent 7 € de la suivante', () => {
    const first = { id: 1, customerId: 1, price: 13, isPaid: true, receivedCents: 2000 }
    const next = { id: 2, customerId: 1, price: 13, isPaid: false }
    assert.equal(customerBalance([first]), 700)
    assert.equal(customerBalance([first, next]), -600)
    // Dans la base, le crédit est attribué à la pose ou non : le reste dû est le même.
    assert.deepEqual(settled([first, next]), [[0, 0, true], [600, 700, false]])
    assert.deepEqual(settled([first, { ...next, creditAppliedCents: 700 }]), [[0, 0, true], [600, 700, false]])
    assert.deepEqual(settled([first, { ...next, receivedCents: 600 }]), [[0, 0, true], [0, 700, true]])
})

test('un client qui paie deux raquettes en une fois ne doit plus rien', () => {
    const jobs = [{ id: 1, customerId: 1, price: 20, isPaid: false }, { id: 2, customerId: 1, price: 20, isPaid: true, receivedCents: 4000 }, { id: 3, customerId: 2, price: 20, isPaid: false }]
    assert.deepEqual(settled(jobs), [[0, 2000, true], [0, 0, true], [2000, 0, false]])
})

test('un crédit qui couvre toute une pose est bien consommé', () => {
    const jobs = [{ id: 1, customerId: 1, price: 20, isPaid: true, receivedCents: 4000 }, { id: 2, customerId: 1, price: 20, isPaid: true, receivedCents: null, creditAppliedCents: 2000 }]
    assert.equal(customerBalance(jobs), 0)
    assert.equal(settleJobs(jobs)[1].receivedCents, 0)
})

test('un crédit attribué reste sur sa pose, et disparaît si le trop-perçu est corrigé', () => {
    const jobs = [
        { id: 1, customerId: 1, price: 20, isPaid: true, receivedCents: 3000 },
        { id: 2, customerId: 1, price: 10, isPaid: false },
        { id: 3, customerId: 1, price: 10, isPaid: true, receivedCents: 0, creditAppliedCents: 1000 },
    ]
    assert.deepEqual(settled(jobs), [[0, 0, true], [1000, 0, false], [0, 1000, true]])
    assert.deepEqual(settled([{ ...jobs[0], receivedCents: 2000 }, jobs[1], jobs[2]]), [[0, 0, true], [1000, 0, false], [1000, 0, false]])
})

test('plan de travail, stats et clients donnent toujours le même montant à encaisser', () => {
    // Suite pseudo-aléatoire fixe : un échec se reproduit à l'identique.
    let seed = 7
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max
    for (let round = 0; round < 500; round++) {
        const jobs = Array.from({ length: 1 + random(12) }, (_, id) => {
            const price = [0, 13, 18.5, 20, 27.9][random(5)]
            return {
                id, customerId: random(4), customerName: '', price, isPaid: random(2) === 1,
                receivedCents: [null, 0, 500, Math.round(price * 100), 4000][random(5)], creditAppliedCents: [0, 0, 700, 2000][random(4)],
                isDone: random(2) === 1, isReturned: random(2) === 1, createdAt: `2026-0${1 + random(9)}-10T00:00:00Z`,
                sport: ['Tennis', 'Badminton'][random(2)], cost: 0, materialCost: 2, stringName: 'BG65', stringSource: 'shop', stringReferenceId: 1,
            }
        })
        const lines = settleJobs(jobs)
        const plan = lines.filter((job) => jobState(job) !== 'closed').reduce((sum, job) => sum + job.dueCents, 0)
        const clients = [...customerBalances(jobs).values()].reduce((sum, balance) => sum + Math.max(0, -balance), 0)
        const stats = activityStats(lines, { period: 'all' })
        assert.equal(plan, clients)
        assert.equal(Math.round(stats.debt * 100), clients)
        assert.equal(Math.round(stats.sports.reduce((sum, row) => sum + row.due, 0) * 100), clients)
        assert.equal(Math.round(activityStats(lines, { period: '1m', sport: 'Tennis' }).totalDebt * 100), clients)
        for (const id of new Set(jobs.map(({ customerId }) => customerId))) {
            const due = lines.filter(({ customerId }) => customerId === id).reduce((sum, job) => sum + job.dueCents, 0)
            assert.equal(due, Math.max(0, -customerBalances(jobs).get(id)!))
        }
    }
})

test('une pose est due dès son entrée au plan de travail, puis la dette baisse à chaque encaissement', () => {
    const job = { price: 13, isPaid: false }
    assert.equal(customerBalance([job]), -1300)
    assert.equal(customerBalance([{ ...job, receivedCents: 500 }]), -800)
    assert.equal(customerBalance([{ ...job, receivedCents: 1300, isPaid: true }]), 0)
})

test('les anciens paiements restent équilibrés et les soldes restent propres à chaque client', () => {
    const jobs = [
        { id: 1, customerId: 3, price: 13, isPaid: true },
        { id: 2, customerId: 4, price: 13, isPaid: false },
    ]
    assert.deepEqual([...customerBalances(jobs)], [[3, 0], [4, -1300]])
    assert.equal(settleJobs(jobs)[0].receivedCents, 1300)
})

test('les montants acceptent la virgule et deux décimales sans arrondi implicite', () => {
    assert.equal(parseCents('20,05'), 2005)
    assert.equal(parseCents('0'), 0)
    for (const input of ['', '-1', '1.234', '1e2', '100000.01']) assert.equal(parseCents(input), null)
})
