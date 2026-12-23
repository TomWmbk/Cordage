import { paymentForJob, toCents, type JobPayment } from './customer-balance.ts'
import { jobStringLabel } from './domain.ts'

export type ActivityJob = JobPayment & {
    createdAt: string; price: number; materialCost: number | null; cost: number;
    isDone: boolean; customerId: number;
    stringName: string | null; stringSource: string; stringReferenceId: number | null;
    sport?: string;
    crossStringSource?: string | null; crossStringName?: string | null; crossStringReferenceId?: number | null;
}

export const STRING_FILTERS = ['shop', 'player', 'hybrid'] as const
export type StringFilter = (typeof STRING_FILTERS)[number]
export type StatsFilter = { year: number | 'all'; sport?: string | null; string?: StringFilter | null }

function stringKey(source: string, referenceId: number | null | undefined, name: string | null | undefined) {
    return source === 'player' ? 'player' : referenceId != null ? `ref-${referenceId}` : `legacy-${name}`
}

export function filterJobs<T extends ActivityJob>(jobs: T[], { year, sport, string }: StatsFilter): T[] {
    return jobs.filter((job) => (year === 'all' || new Date(job.createdAt).getUTCFullYear() === year)
        && (!sport || job.sport === sport)
        && (!string || (string === 'hybrid' ? Boolean(job.crossStringSource) : !job.crossStringSource && job.stringSource === string)))
}

// Statuts par sport : à corder, prêtes (faites, pas rendues), rendues, rendues non payées.
export function statusBreakdown(jobs: ActivityJob[]) {
    const rows = new Map<string, { sport: string; total: number; todo: number; ready: number; returned: number; returnedUnpaid: number; due: number }>()
    for (const job of jobs) {
        const sport = job.sport ?? 'Autre'
        const row = rows.get(sport) ?? { sport, total: 0, todo: 0, ready: 0, returned: 0, returnedUnpaid: 0, due: 0 }
        row.total++
        if (!job.isDone) row.todo++
        else if (!job.isReturned) row.ready++
        if (job.isReturned) row.returned++
        if (job.isReturned && !job.isPaid) row.returnedUnpaid++
        row.due += paymentForJob(job).dueCents / 100
        rows.set(sport, row)
    }
    return [...rows.values()].sort((a, b) => b.total - a.total)
}

// Poses ajoutées par jour de la semaine, lundi en premier.
export function weekRhythm(jobs: ActivityJob[]) {
    const days = [0, 0, 0, 0, 0, 0, 0]
    for (const job of jobs) days[(new Date(job.createdAt).getUTCDay() + 6) % 7]++
    return days
}

export function activityStats(jobs: ActivityJob[], year: number | 'all', filter: Omit<StatsFilter, 'year'> = {}) {
    const selected = filterJobs(jobs, { ...filter, year })
    const months = Array.from({ length: 12 }, (_, month) => ({ month, volume: 0, revenue: 0 }))
    const reels = new Map<string, { name: string; volume: number; revenue: number; cost: number; unknown: number }>()
    let revenue = 0, costs = 0, unknown = 0, volume = 0, outstanding = 0, returnedUnpaid = 0, fullyPaidTotal = 0
    for (const job of selected) {
        const month = months[new Date(job.createdAt).getUTCMonth()]
        const knownCost = job.materialCost ?? (job.stringSource === 'player' && job.crossStringSource !== 'shop' ? 0 : job.cost > 0 ? job.cost : null)
        const key = job.crossStringSource
            ? `hybrid-${stringKey(job.stringSource, job.stringReferenceId, job.stringName)}-${stringKey(job.crossStringSource, job.crossStringReferenceId, job.crossStringName)}`
            : stringKey(job.stringSource, job.stringReferenceId, job.stringName)
        const name = job.crossStringSource ? jobStringLabel(job) : job.stringSource === 'player' ? 'Bobine du joueur' : job.stringName ?? 'Cordage inconnu'
        const reel = reels.get(key) ?? { name, volume: 0, revenue: 0, cost: 0, unknown: 0 }
        const { dueCents } = paymentForJob(job)
        const settled = (toCents(job.price) - dueCents) / 100
        revenue += settled
        month.revenue += settled
        reel.revenue += settled
        outstanding += dueCents / 100
        if (job.isReturned) returnedUnpaid += dueCents / 100
        if (job.isPaid) fullyPaidTotal += job.price
        if (job.isDone) { volume++; month.volume++; reel.volume++ }
        // Materials are consumed once done; paid jobs also need their cost accounted for.
        if (job.isDone || job.isPaid) {
            if (knownCost === null) { unknown++; reel.unknown++ }
            else { costs += knownCost; reel.cost += knownCost }
        }
        reels.set(key, reel)
    }
    const paid = selected.filter(j => j.isPaid)
    return { revenue, costs, unknown, volume, outstanding, returnedUnpaid,
        total: selected.length,
        margin: revenue - costs, average: paid.length ? fullyPaidTotal / paid.length : 0,
        customers: new Set(selected.map(j => j.customerId)).size,
        months, reels: [...reels.values()].sort((a, b) => b.volume - a.volume),
        sports: statusBreakdown(selected), week: weekRhythm(selected) }
}
