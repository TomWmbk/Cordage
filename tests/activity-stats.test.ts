import test from 'node:test'
import assert from 'node:assert/strict'
import { activityStats, filterJobs, jobState, parseJobFilter, parsePeriod, timeline, type ActivityJob } from '../lib/activity-stats.ts'

const job: ActivityJob = { createdAt: '2026-05-01T12:00:00Z', price: 20, cost: 0, materialCost: 4, isDone: true, isPaid: true, isReturned: true, customerId: 1, sport: 'Tennis', stringName: 'Yonex BG65', stringSource: 'shop', stringReferenceId: 1 }
const now = new Date('2026-12-29T10:00:00Z')

test('annual figures count receipts, consumed material, unpaid returns and unknown costs', () => {
    const result = activityStats([job, { ...job, isPaid: false }, { ...job, materialCost: null }, { ...job, createdAt: '2025-01-01T00:00:00Z' }], { period: 2026 }, now)
    assert.equal(result.revenue, 40)
    assert.equal(result.costs, 8)
    assert.equal(result.margin, 32)
    assert.equal(result.unknown, 1)
    assert.equal(result.debt, 20)
    assert.equal(result.volume, 3)
    assert.equal(result.reels[0].volume, 3)
    assert.equal(result.timeline.length, 12)
    assert.equal(result.timeline[4].revenue, 40)
})

test('player reels have no material cost and empty periods have zero averages', () => {
    assert.equal(activityStats([{ ...job, stringSource: 'player', materialCost: null }], { period: 'all' }, now).unknown, 0)
    assert.equal(activityStats([], { period: 'all' }, now).average, 0)
})

test('partial payments and applied credit reduce the balance without counting the overpayment twice', () => {
    const first = { ...job, price: 13, receivedCents: 2000, materialCost: 3 }
    const second = { ...job, price: 13, isPaid: false, creditAppliedCents: 700, receivedCents: 200, materialCost: 5 }
    const result = activityStats([first, second], { period: 'all' }, now)
    assert.equal(result.revenue, 22)
    assert.equal(result.debt, 4)
    assert.equal(result.reels[0].cost, 8)
    assert.equal(result.margin, 14)
})

test('an unpaid racket is due as soon as it is returned, not before', () => {
    const ready = { ...job, isPaid: false, isReturned: false }
    const before = activityStats([ready], { period: 'all' }, now)
    assert.deepEqual([before.debt, before.upcoming], [0, 20])
    const after = activityStats([{ ...ready, isReturned: true }], { period: 'all' }, now)
    assert.deepEqual([after.debt, after.upcoming], [20, 0])
    assert.equal(after.sports[0].due, 20)
})

test('every racket is in exactly one state', () => {
    const flags = [false, true]
    const states = flags.flatMap((isDone) => flags.flatMap((isPaid) => flags.map((isReturned) => jobState({ isDone, isPaid, isReturned }))))
    assert.deepEqual(states, ['todo', 'todo', 'todo', 'todo', 'ready-unpaid', 'returned-unpaid', 'ready-paid', 'closed'])
})

test('stats filter by sport, string and state, and state counts ignore the selected state', () => {
    const jobs: ActivityJob[] = [
        { ...job, isPaid: false },
        job,
        { ...job, isDone: false, isReturned: false, isPaid: false },
        { ...job, sport: 'Badminton', isReturned: false, isPaid: false, crossStringSource: 'player', crossStringName: 'Boyau' },
    ]
    const all = activityStats(jobs, { period: 'all' }, now)
    assert.deepEqual(all.sports.map(({ sport, total, todo, ready, returned, returnedUnpaid }) => ({ sport, total, todo, ready, returned, returnedUnpaid })), [
        { sport: 'Tennis', total: 3, todo: 1, ready: 0, returned: 2, returnedUnpaid: 1 },
        { sport: 'Badminton', total: 1, todo: 0, ready: 1, returned: 0, returnedUnpaid: 0 },
    ])
    assert.equal(activityStats(jobs, { period: 'all', sport: 'Badminton' }, now).total, 1)
    assert.equal(activityStats(jobs, { period: 'all', string: 'hybrid' }, now).total, 1)
    assert.equal(activityStats(jobs, { period: 'all', string: 'shop' }, now).total, 3)
    assert.equal(activityStats(jobs, { period: 'all', state: 'done' }, now).total, 3)
    const unpaid = activityStats(jobs, { period: 'all', state: 'returned-unpaid' }, now)
    assert.equal(unpaid.total, 1)
    assert.deepEqual(unpaid.states, { 'todo': 1, 'done': 3, 'ready-unpaid': 1, 'ready-paid': 0, 'returned-unpaid': 1, 'closed': 1 })
})

test('rolling periods start on the same day n months ago, clamped to the end of the month', () => {
    const at = (createdAt: string) => ({ ...job, createdAt })
    const jobs = [at('2026-11-28T23:00:00Z'), at('2026-11-29T00:00:00Z'), at('2026-06-29T08:00:00Z'), at('2025-12-28T08:00:00Z')]
    assert.deepEqual((['1m', '6m', '12m', 'all'] as const).map((period) => filterJobs(jobs, { period }, now).length), [1, 3, 3, 4])
    assert.equal(filterJobs([at('2026-02-28T08:00:00Z')], { period: '1m' }, new Date('2026-03-31T10:00:00Z')).length, 1)
})

test('the timeline goes by day, month or year and keeps every selected job', () => {
    const jobs = [job, { ...job, createdAt: '2026-12-20T12:00:00Z' }]
    const revenue = (points: { revenue: number }[]) => points.reduce((sum, point) => sum + point.revenue, 0)
    const month = timeline(filterJobs(jobs, { period: '1m' }, now), '1m', now)
    assert.deepEqual([month.length, revenue(month)], [31, 20])
    const all = timeline(jobs, 'all', now)
    assert.deepEqual([all.length, revenue(all)], [8, 40])
    const old = timeline([...jobs, { ...job, createdAt: '2023-07-01T00:00:00Z' }], 'all', now)
    assert.deepEqual(old.map(({ label }) => label), ['2023', '2024', '2025', '2026'])
    assert.equal(revenue(old), 60)
    assert.equal(timeline([], 'all', now).length, 1)
})

test('mobile filters are allowlisted and older app versions can still send a year', () => {
    assert.deepEqual(parseJobFilter(new URLSearchParams('period=6m&sport=Squash&state=returned-unpaid')), { period: '6m', sport: 'Squash', string: null, state: 'returned-unpaid' })
    assert.deepEqual(parseJobFilter(new URLSearchParams('year=2025&sport=Padel&state=x')), { period: 2025, sport: null, string: null, state: null })
    assert.deepEqual([null, '', 'all', '3m'].map(parsePeriod), ['all', 'all', 'all', 'all'])
})
