import type { Prisma } from '@prisma/client'
import { parseCents } from './customer-balance.ts'
import { stringDisplayName } from './domain.ts'
import { parseMetres, poseLength, type LengthsBySport } from './string-lengths.ts'

const MAX_REEL_CM = 200_000
export const MAX_ALERT_POSES = 100

// En vente, et soit sans bobine suivie, soit avec une bobine assez longue pour la coupe.
export function availableStringReference(cutCm: number) {
    return {
        isInStock: true,
        OR: [{ purchases: { none: {} } }, { purchases: { some: { remainingCm: { gte: cutCm } } } }],
    } satisfies Prisma.StringReferenceWhereInput
}

export const reelSelect = { id: true, purchaseCents: true, lengthCm: true, remainingCm: true, createdAt: true } as const

// Seuil d'alerte, en poses restantes. Un stock vide est toujours bas, même sans alerte.
export function stockLevel(poses: number, threshold: number) {
    if (poses === 0 || poses < threshold) return 'low'
    return poses < threshold + 8 ? 'warning' : 'good'
}

// Champs en mètres. Longueur restante vide : bobine neuve.
export function parseReelInput(formData: FormData) {
    const purchaseCents = parseCents(formData.get('purchasePrice'))
    const lengthCm = parseMetres(formData.get('length'))
    const remaining = formData.get('remainingLength')
    const remainingCm = remaining === null || remaining === '' ? lengthCm : parseMetres(remaining)
    if (purchaseCents === null || lengthCm === null || lengthCm < 100 || lengthCm > MAX_REEL_CM) return null
    if (remainingCm === null || remainingCm > lengthCm) return null
    return { purchaseCents, lengthCm, remainingCm }
}

// Une pose ne se raccorde pas entre deux bobines : chaque bobine compte ses poses entières.
export function posesLeft(reels: { remainingCm: number }[], poseCm: number) {
    return reels.reduce((sum, reel) => sum + Math.floor(reel.remainingCm / poseCm), 0)
}

// Cordages en vente passés sous leur seuil, les plus urgents d'abord. Sans bobine suivie, pas d'alerte.
export function lowStock<T extends { id: number; brand: string; model: string; gauge: string | null; sport: string | null; isInStock: boolean; lowStockPoses: number | null; purchases: { remainingCm: number }[] }>(
    references: T[], defaultPoses: number, lengths: LengthsBySport,
) {
    return references
        .filter(({ isInStock, purchases }) => isInStock && purchases.length > 0)
        .map((reference) => ({
            id: reference.id,
            name: stringDisplayName(reference),
            poses: posesLeft(reference.purchases, poseLength(lengths, reference.sport)),
            threshold: reference.lowStockPoses ?? defaultPoses,
        }))
        .filter(({ poses, threshold }) => poses < threshold)
        .sort((a, b) => a.poses - b.poses)
}

export const lowStockSelect = {
    id: true, brand: true, model: true, gauge: true, sport: true, isInStock: true, lowStockPoses: true,
    purchases: { select: { remainingCm: true } },
} as const

function parsePoses(value: FormDataEntryValue | null) {
    if (typeof value !== 'string' || !/^\d{1,3}$/.test(value.trim())) return null
    const poses = Number(value.trim())
    return poses <= MAX_ALERT_POSES ? poses : null
}

// Champs : lowStockPoses, puis threshold_<id> (vide : seuil général) et email_<id> pour chaque cordage affiché.
export function parseStockAlertsInput(formData: FormData, referenceIds: number[]) {
    const lowStockPoses = parsePoses(formData.get('lowStockPoses'))
    const references = referenceIds.filter((id) => formData.has(`threshold_${id}`)).map((id) => {
        const value = formData.get(`threshold_${id}`)
        return { id, inherits: value === '', lowStockPoses: parsePoses(value), lowStockEmail: formData.get(`email_${id}`) === 'on' }
    })
    if (lowStockPoses === null || references.some((reference) => !reference.inherits && reference.lowStockPoses === null)) {
        return { ok: false as const, error: `Un seuil est un nombre de poses entre 0 et ${MAX_ALERT_POSES}` }
    }
    return { ok: true as const, data: { lowStockPoses, references: references.map(({ id, lowStockPoses, lowStockEmail }) => ({ id, lowStockPoses, lowStockEmail })) } }
}

export function cutCost(reel: { purchaseCents: number; lengthCm: number }, cutCm: number) {
    return reel.purchaseCents / 100 * cutCm / reel.lengthCm
}

export function summarizeReels(reels: { lengthCm: number; remainingCm: number; purchaseCents: number }[], poseCm: number) {
    if (reels.length === 0) return { remainingCm: null, poses: null, costPerPose: null }
    const sum = (key: 'lengthCm' | 'remainingCm' | 'purchaseCents') => reels.reduce((total, reel) => total + reel[key], 0)
    return {
        remainingCm: sum('remainingCm'),
        poses: posesLeft(reels, poseCm),
        costPerPose: cutCost({ purchaseCents: sum('purchaseCents'), lengthCm: sum('lengthCm') }, poseCm),
    }
}
