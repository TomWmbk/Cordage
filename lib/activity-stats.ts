import { toCents } from './customer-balance.ts'
import { SPORTS, jobStringLabel, type Sport } from './domain.ts'

// dueCents et isPaid viennent de settleJobs.
export type ActivityJob = {
    price: number; isPaid: boolean; dueCents: number;
    createdAt: string; materialCost: number | null; cost: number;
    isDone: boolean; isReturned: boolean; customerId: number; customerName: string; sport: string;
    stringName: string | null; stringSource: string; stringReferenceId: number | null;
    crossStringSource?: string | null; crossStringName?: string | null; crossStringReferenceId?: number | null;
}

// Chaque raquette est dans un seul état. Dashboard, stats et app mobile partagent cette règle.
export const JOB_STATES = ['todo', 'ready-unpaid', 'ready-paid', 'returned-unpaid', 'closed'] as const
export type JobState = (typeof JOB_STATES)[number]
export const JOB_STATE_LABELS: Record<JobState, { one: string; many: string }> = {
    'todo': { one: 'À corder', many: 'À corder' },
    'ready-unpaid': { one: 'Prête, non payée', many: 'Prêtes non payées' },
    'ready-paid': { one: 'Prête, payée', many: 'Prêtes payées' },
    'returned-unpaid': { one: 'Rendue, non payée', many: 'Rendues non payées' },
    'closed': { one: 'Terminée', many: 'Rendues et payées' },
}

// Filtres de l'encadré, dans l'ordre d'affichage. « done » regroupe toutes les raquettes cordées, rendues ou non.
export const STATE_FILTERS = ['todo', 'done', 'ready-unpaid', 'ready-paid', 'returned-unpaid', 'closed'] as const
export type StateFilter = (typeof STATE_FILTERS)[number]
export const STATE_FILTER_LABELS: Record<StateFilter, string> = {
    'todo': JOB_STATE_LABELS.todo.many,
    'done': 'Raquettes faites',
    'ready-unpaid': JOB_STATE_LABELS['ready-unpaid'].many,
    'ready-paid': JOB_STATE_LABELS['ready-paid'].many,
    'returned-unpaid': JOB_STATE_LABELS['returned-unpaid'].many,
    'closed': JOB_STATE_LABELS.closed.many,
}

export function jobState(job: { isDone: boolean; isPaid: boolean; isReturned: boolean }): JobState {
    if (!job.isDone) return 'todo'
    if (!job.isReturned) return job.isPaid ? 'ready-paid' : 'ready-unpaid'
    return job.isPaid ? 'closed' : 'returned-unpaid'
}

export const ROLLING_PERIODS = [['1m', '1 mois', 1], ['6m', '6 mois', 6], ['12m', '1 an', 12]] as const
// Durée glissante, année civile ou tout depuis le début.
export type Period = (typeof ROLLING_PERIODS)[number][0] | 'all' | number

export const STRING_FILTERS = ['shop', 'player', 'hybrid'] as const
export type StringFilter = (typeof STRING_FILTERS)[number]
export type JobFilter = { period: Period; sport?: Sport | null; string?: StringFilter | null; state?: StateFilter | null }

export function parsePeriod(value: string | null): Period {
    const year = Number(value)
    if (value && Number.isInteger(year) && year > 2000 && year < 3000) return year
    return ROLLING_PERIODS.find(([key]) => key === value)?.[0] ?? 'all'
}

export function parseJobFilter(params: URLSearchParams): JobFilter {
    return {
        period: parsePeriod(params.get('period') ?? params.get('year')),
        sport: SPORTS.find((value) => value === params.get('sport')) ?? null,
        string: STRING_FILTERS.find((value) => value === params.get('string')) ?? null,
        state: STATE_FILTERS.find((value) => value === params.get('state')) ?? null,
    }
}

function rollingStart(period: Period, now: Date): Date | null {
    const months = ROLLING_PERIODS.find(([key]) => key === period)?.[2]
    if (!months) return null
    // Le 31 mars moins un mois donne le 28 février, pas le 3 mars.
    const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1, 0)).getUTCDate()
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, Math.min(now.getUTCDate(), lastDay)))
}

export function filterJobs<T extends ActivityJob>(jobs: T[], { period, sport, string, state }: JobFilter, now = new Date()): T[] {
    const start = rollingStart(period, now)
    return jobs.filter((job) => (!start || new Date(job.createdAt) >= start)
        && (typeof period !== 'number' || new Date(job.createdAt).getUTCFullYear() === period)
        && (!sport || job.sport === sport)
        && (!state || (state === 'done' ? job.isDone : jobState(job) === state))
        && (!string || (string === 'hybrid' ? Boolean(job.crossStringSource) : !job.crossStringSource && job.stringSource === string)))
}

export function countStates(jobs: ActivityJob[]) {
    const counts = Object.fromEntries(STATE_FILTERS.map((state) => [state, 0])) as Record<StateFilter, number>
    for (const job of jobs) {
        counts[jobState(job)]++
        if (job.isDone) counts.done++
    }
    return counts
}

export function sportBreakdown(jobs: ActivityJob[]) {
    const rows = new Map<string, { sport: string; total: number; todo: number; ready: number; returned: number; returnedUnpaid: number; unpaid: number; due: number }>()
    for (const job of jobs) {
        const row = rows.get(job.sport) ?? { sport: job.sport, total: 0, todo: 0, ready: 0, returned: 0, returnedUnpaid: 0, unpaid: 0, due: 0 }
        const state = jobState(job)
        row.total++
        if (state === 'todo') row.todo++
        else if (state === 'returned-unpaid' || state === 'closed') row.returned++
        else row.ready++
        if (state === 'returned-unpaid') row.returnedUnpaid++
        if (job.dueCents > 0) row.unpaid++
        row.due += job.dueCents / 100
        rows.set(job.sport, row)
    }
    return [...rows.values()].sort((a, b) => b.total - a.total)
}

// Poses ajoutées par jour de la semaine, lundi en premier.
export function weekRhythm(jobs: ActivityJob[]) {
    const days = [0, 0, 0, 0, 0, 0, 0]
    for (const job of jobs) days[(new Date(job.createdAt).getUTCDay() + 6) % 7]++
    return days
}

function settledEuros(job: ActivityJob) {
    return (toCents(job.price) - job.dueCents) / 100
}

// Une case par jour sur un mois, par mois jusqu'à deux ans, par année au-delà.
export function periodBuckets(jobs: { createdAt: string }[], period: Period, now = new Date()) {
    const first = jobs.reduce((min, job) => job.createdAt < min ? job.createdAt : min, now.toISOString())
    const start = rollingStart(period, now) ?? (period === 'all' ? new Date(first) : new Date(Date.UTC(period as number, 0, 1)))
    const end = typeof period === 'number' ? new Date(Date.UTC(period, 11, 31)) : now
    const monthSpan = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth()
    const unit: 'day' | 'month' | 'year' = period === '1m' ? 'day' : monthSpan < 24 ? 'month' : 'year'
    const keyLength = { day: 10, month: 7, year: 4 }[unit]

    const buckets: { key: string; label: string }[] = []
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), unit === 'year' ? 0 : start.getUTCMonth(), unit === 'day' ? start.getUTCDate() : 1))
    while (cursor <= end) {
        const label = unit === 'year' ? String(cursor.getUTCFullYear()) : cursor.toLocaleDateString('fr-FR', {
            timeZone: 'UTC',
            ...(unit === 'day' ? { day: 'numeric', month: 'numeric' } : { month: 'short', ...(typeof period === 'number' ? {} : { year: '2-digit' }) }),
        })
        buckets.push({ key: cursor.toISOString().slice(0, keyLength), label })
        if (unit === 'day') cursor.setUTCDate(cursor.getUTCDate() + 1)
        else if (unit === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1)
        else cursor.setUTCFullYear(cursor.getUTCFullYear() + 1)
    }
    return { unit, buckets, keyOf: (job: { createdAt: string }) => job.createdAt.slice(0, keyLength) }
}

export function timeline(jobs: ActivityJob[], period: Period, now = new Date()) {
    const { buckets, keyOf } = periodBuckets(jobs, period, now)
    const points = new Map(buckets.map(({ key, label }) => [key, { label, volume: 0, revenue: 0 }]))
    for (const job of jobs) {
        const point = points.get(keyOf(job))
        if (!point) continue
        point.revenue += settledEuros(job)
        if (job.isDone) point.volume++
    }
    return [...points.values()]
}

export type ShopString = { id: number; name: string; sport: string | null; isInStock: boolean }

// Les cordages en vente apparaissent dans les stats même s'ils n'ont pas servi.
export function stringsInStock<T extends ShopString>(strings: T[], { sport }: JobFilter) {
    return strings.filter((string) => string.isInStock && (!sport || !string.sport || string.sport === sport))
}

// À qui un cordage a été posé : une ligne par client, du plus servi au moins servi. lastAt : sa pose la plus récente.
export function stringCustomers(jobs: ActivityJob[]) {
    const customers = new Map<number, { id: number; name: string; volume: number; lastAt: string }>()
    for (const { isDone, customerId, customerName, createdAt } of jobs) {
        if (!isDone) continue
        const customer = customers.get(customerId) ?? { id: customerId, name: customerName, volume: 0, lastAt: createdAt }
        customer.volume++
        if (createdAt > customer.lastAt) customer.lastAt = createdAt
        customers.set(customerId, customer)
    }
    return [...customers.values()].sort((a, b) => b.volume - a.volume || b.lastAt.localeCompare(a.lastAt))
}

function stringKey(source: string, referenceId: number | null | undefined, name: string | null | undefined) {
    return source === 'player' ? 'player' : referenceId != null ? `ref-${referenceId}` : `legacy-${name}`
}

export function activityStats(jobs: ActivityJob[], filter: JobFilter, now = new Date(), strings: ShopString[] = []) {
    const selected = filterJobs(jobs, filter, now)
    // Les poses les plus anciennes ne gardent que le nom du cordage : elles rejoignent la référence du même nom.
    const idByName = new Map([
        ...jobs.flatMap((job) => [[job.stringName, job.stringReferenceId], [job.crossStringName, job.crossStringReferenceId]] as const).filter(([, id]) => id != null),
        ...strings.map(({ id, name }) => [name, id] as const),
    ])
    // Un cordage renommé dans le stock prend son nouveau nom partout, même pour les poses d'avant.
    const nameById = new Map(strings.map(({ id, name }) => [id, name]))
    const nameFor = (id: number | null | undefined, name: string | null | undefined) => nameById.get(id ?? idByName.get(name) ?? 0) ?? name ?? null
    const keyFor = (source: string, id: number | null | undefined, name: string | null | undefined) => stringKey(source, id ?? idByName.get(name), name)
    const empty = (name: string) => ({ name, volume: 0, revenue: 0, cost: 0, unknown: 0, jobs: [] as ActivityJob[] })
    const reels = new Map<string, ReturnType<typeof empty>>()
    if (!filter.string || filter.string === 'shop') {
        for (const { id, name } of stringsInStock(strings, filter)) reels.set(stringKey('shop', id, name), empty(name))
    }
    let revenue = 0, costs = 0, unknown = 0, volume = 0, debtCents = 0, unpaid = 0, paidCount = 0, paidTotal = 0
    for (const job of selected) {
        const knownCost = job.materialCost ?? (job.stringSource === 'player' && job.crossStringSource !== 'shop' ? 0 : job.cost > 0 ? job.cost : null)
        const key = job.crossStringSource
            ? `hybrid-${keyFor(job.stringSource, job.stringReferenceId, job.stringName)}-${keyFor(job.crossStringSource, job.crossStringReferenceId, job.crossStringName)}`
            : keyFor(job.stringSource, job.stringReferenceId, job.stringName)
        const stringName = nameFor(job.stringReferenceId, job.stringName)
        const name = job.crossStringSource
            ? jobStringLabel({ ...job, stringName, crossStringName: nameFor(job.crossStringReferenceId, job.crossStringName) })
            : job.stringSource === 'player' ? 'Bobine du joueur' : stringName ?? 'Cordage inconnu'
        const reel = reels.get(key) ?? empty(name)
        reel.jobs.push(job)
        const settled = settledEuros(job)
        revenue += settled
        reel.revenue += settled
        debtCents += job.dueCents
        if (job.dueCents > 0) unpaid++
        if (job.isPaid) { paidCount++; paidTotal += job.price }
        if (job.isDone) { volume++; reel.volume++ }
        // La matière est consommée à la pose ; une pose payée d'avance compte aussi son coût.
        if (job.isDone || job.isPaid) {
            if (knownCost === null) { unknown++; reel.unknown++ }
            else { costs += knownCost; reel.cost += knownCost }
        }
        reels.set(key, reel)
    }
    return {
        revenue, costs, unknown, volume,
        margin: revenue - costs,
        debt: debtCents / 100,
        // Le même total que sur le plan de travail et la page Clients, quels que soient les filtres.
        totalDebt: jobs.reduce((sum, job) => sum + job.dueCents, 0) / 100,
        unpaid,
        total: selected.length,
        average: paidCount ? paidTotal / paidCount : 0,
        customers: new Set(selected.map((job) => job.customerId)).size,
        states: countStates(filterJobs(jobs, { ...filter, state: null }, now)),
        timeline: timeline(selected, filter.period, now),
        reels: [...reels.values()].map(({ jobs, ...reel }) => ({ ...reel, customers: stringCustomers(jobs) })).sort((a, b) => b.volume - a.volume || b.revenue - a.revenue || a.name.localeCompare(b.name, 'fr')),
        sports: sportBreakdown(selected),
        week: weekRhythm(selected),
    }
}
