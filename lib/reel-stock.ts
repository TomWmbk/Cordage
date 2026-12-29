import type { Prisma } from '@prisma/client'
import { parseCents } from './customer-balance.ts'
import { parseMetres } from './string-lengths.ts'

export const LOW_STOCK = 5
const MAX_REEL_CM = 200_000

// En vente, et soit sans bobine suivie, soit avec une bobine assez longue pour la coupe.
export function availableStringReference(cutCm: number) {
    return {
        isInStock: true,
        OR: [{ purchases: { none: {} } }, { purchases: { some: { remainingCm: { gte: cutCm } } } }],
    } satisfies Prisma.StringReferenceWhereInput
}

export const reelSelect = { id: true, purchaseCents: true, lengthCm: true, remainingCm: true, createdAt: true } as const

export function stockLevel(poses: number) {
    if (poses < LOW_STOCK) return 'low'
    return poses < 13 ? 'warning' : 'good'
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
