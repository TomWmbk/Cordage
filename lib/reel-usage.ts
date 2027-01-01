import { filterJobs, periodBuckets, stringCustomers, stringsInStock, type ActivityJob, type JobFilter, type ShopString } from './activity-stats.ts'
import { cutsFor, poseLength, type LengthsBySport } from './string-lengths.ts'

export type UsageJob = ActivityJob & {
    reelPurchaseId: number | null; reelCm: number | null
    crossReelPurchaseId: number | null; crossReelCm: number | null
}

export type StockReel = { id: number; purchaseCents: number; lengthCm: number; remainingCm: number; createdAt: string }
export type StockReference = ShopString & { jobsPerReel: number | null; purchases: StockReel[] }

// Longueur d'une bobine quand aucune n'a été enregistrée pour ce cordage.
const STANDARD_REEL_CM = 20_000

type Cut = { referenceId: number | null; name: string; cm: number; reelId: number | null; estimated: boolean }

// Cordage de l'atelier pris par une raquette faite : une coupe, ou deux pour un hybride.
// Avant le suivi au mètre, la longueur n'était pas enregistrée : on prend celle réglée pour le sport.
function cutsOf(job: UsageJob, lengths: LengthsBySport): Cut[] {
    if (!job.isDone) return []
    const { mainsCm, crossesCm } = cutsFor(lengths, job.sport, Boolean(job.crossStringSource))
    const cuts: Cut[] = []
    if (job.stringSource === 'shop') cuts.push({ referenceId: job.stringReferenceId, name: job.stringName ?? 'Cordage inconnu', cm: job.reelCm ?? mainsCm, reelId: job.reelPurchaseId, estimated: job.reelCm === null })
    if (job.crossStringSource === 'shop') cuts.push({ referenceId: job.crossStringReferenceId ?? null, name: job.crossStringName ?? 'Cordage inconnu', cm: job.crossReelCm ?? crossesCm, reelId: job.crossReelPurchaseId, estimated: job.crossReelCm === null })
    return cuts
}

function reelLength(reference: StockReference | undefined, reelId: number | null, lengths: LengthsBySport) {
    const reel = reference?.purchases.find(({ id }) => id === reelId) ?? reference?.purchases.at(-1)
    if (reel) return reel.lengthCm
    return reference?.jobsPerReel ? reference.jobsPerReel * poseLength(lengths, reference.sport) : STANDARD_REEL_CM
}

// Cordage consommé sur la période, en mètres et en bobines, par cordage puis dans le temps.
export function reelUsage(jobs: UsageJob[], references: StockReference[], lengths: LengthsBySport, filter: JobFilter, now = new Date()) {
    const byId = new Map(references.map((reference) => [reference.id, reference]))
    // Les poses les plus anciennes ne gardent que le nom du cordage.
    const byName = new Map(references.map((reference) => [reference.name, reference]))
    const selected = filterJobs(jobs, filter, now)
    const { unit, buckets, keyOf } = periodBuckets(selected, filter.period, now)

    const empty = () => ({ poses: 0, cm: 0, reels: 0 })
    const total = { ...empty(), estimatedCm: 0 }
    const emptyRow = (name: string) => ({ name, ...empty(), jobs: [] as UsageJob[] })
    const rows = new Map<string, ReturnType<typeof emptyRow>>()
    // Tous les cordages de l'atelier apparaissent, même ceux qui n'ont pas servi sur la période.
    if (filter.string !== 'player') {
        for (const { id, name } of stringsInStock(references, filter)) rows.set(`ref-${id}`, emptyRow(name))
    }
    const points = new Map(buckets.map(({ key, label }) => [key, { label, ...empty() }]))

    for (const job of selected) {
        const cuts = cutsOf(job, lengths)
        if (cuts.length === 0) continue
        const point = points.get(keyOf(job))
        const counted = new Set<object>()
        for (const cut of cuts) {
            const reference = (cut.referenceId === null ? undefined : byId.get(cut.referenceId)) ?? byName.get(cut.name)
            const key = reference ? `ref-${reference.id}` : cut.name
            const row = rows.get(key) ?? emptyRow(reference?.name ?? cut.name)
            rows.set(key, row)
            if (!counted.has(row)) row.jobs.push(job)
            const reels = cut.cm / reelLength(reference, cut.reelId, lengths)
            for (const target of [total, row, point]) {
                if (!target) continue
                target.cm += cut.cm
                target.reels += reels
                // Un hybride compte pour une seule raquette, même avec deux coupes.
                if (!counted.has(target)) target.poses++
                counted.add(target)
            }
            if (cut.estimated) total.estimatedCm += cut.cm
        }
    }

    return { ...total, unit, rows: [...rows.values()].map(({ jobs, ...row }) => ({ ...row, customers: stringCustomers(jobs) })).sort((a, b) => b.cm - a.cm || a.name.localeCompare(b.name, 'fr')), timeline: [...points.values()] }
}

export type ReelStatus = 'open' | 'new' | 'finished'
const STATUS_ORDER: ReelStatus[] = ['open', 'new', 'finished']

// Toutes les bobines achetées, entamées d'abord. Terminée : plus assez de cordage pour une pose entière.
export function allReels(jobs: UsageJob[], references: StockReference[], lengths: LengthsBySport) {
    const strung = new Map<number, UsageJob[]>()
    for (const job of jobs) {
        for (const reelId of new Set([job.reelPurchaseId, job.crossReelPurchaseId])) {
            if (reelId !== null) strung.set(reelId, [...strung.get(reelId) ?? [], job])
        }
    }
    return references.flatMap(({ name, sport, purchases }) => purchases.map((reel) => {
        const status: ReelStatus = reel.remainingCm < poseLength(lengths, sport) ? 'finished' : reel.remainingCm === reel.lengthCm ? 'new' : 'open'
        return { ...reel, name, sport, poses: strung.get(reel.id)?.length ?? 0, customers: stringCustomers(strung.get(reel.id) ?? []), status }
    })).sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
}

export function formatReels(reels: number) {
    const rounded = reels > 0 && reels < 0.05 ? 0.1 : reels
    return rounded.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}
