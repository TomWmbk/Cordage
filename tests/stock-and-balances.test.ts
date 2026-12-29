import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCents, paymentForJob, customerBalance, customerBalances } from '../lib/customer-balance.ts'
import { summarizeReels, stockLevel, parseReelInput } from '../lib/reel-stock.ts'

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

test('le niveau passe au rouge sous cinq poses et au vert dès treize', () => {
    assert.deepEqual([0, 4, 5, 12, 13, 19].map(stockLevel), ['low', 'low', 'warning', 'warning', 'good', 'good'])
})

test('20 € reçus pour une pose à 13 € donnent 7 € de crédit utilisable', () => {
    const first = { price: 13, isPaid: true, isReturned: true, receivedCents: 2000 }
    const next = { price: 13, isPaid: false, isReturned: false, creditAppliedCents: 700 }
    assert.equal(customerBalance([first]), 700)
    assert.equal(paymentForJob(next).dueCents, 600)
    assert.equal(customerBalance([first, next]), 0)
    assert.equal(customerBalance([first, { ...next, receivedCents: 600, isPaid: true, isReturned: true }]), 0)
})

test('une raquette non rendue ne crée pas de dette, puis la dette baisse à chaque encaissement', () => {
    const job = { price: 13, isPaid: false, receivedCents: 500, isReturned: false }
    assert.equal(customerBalance([job]), 0)
    assert.equal(customerBalance([{ ...job, isReturned: true }]), -800)
    assert.equal(customerBalance([{ ...job, receivedCents: 1300, isReturned: true, isPaid: true }]), 0)
})

test('les anciens paiements restent équilibrés et les soldes restent propres à chaque client', () => {
    const jobs = [
        { customerId: 3, price: 13, isPaid: true, isReturned: true },
        { customerId: 4, price: 13, isPaid: false, isReturned: true },
    ]
    assert.deepEqual([...customerBalances(jobs)], [[3, 0], [4, -1300]])
    assert.equal(paymentForJob(jobs[0]).receivedCents, 1300)
})

test('les montants acceptent la virgule et deux décimales sans arrondi implicite', () => {
    assert.equal(parseCents('20,05'), 2005)
    assert.equal(parseCents('0'), 0)
    for (const input of ['', '-1', '1.234', '1e2', '100000.01']) assert.equal(parseCents(input), null)
})
