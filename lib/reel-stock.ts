import type { Prisma } from '@prisma/client'
import { parseCents } from './customer-balance.ts'

export const LOW_STOCK = 5

export const availableStringReference = {
    isInStock: true,
    OR: [{ purchases: { none: {} } }, { purchases: { some: { remaining: { gt: 0 } } } }],
} satisfies Prisma.StringReferenceWhereInput

export const reelSelect = { id: true, purchaseCents: true, capacity: true, remaining: true, createdAt: true } as const

export function stockLevel(remaining: number) {
    if (remaining < LOW_STOCK) return 'low'
    return remaining < 13 ? 'warning' : 'good'
}

export function parseReelPurchase(formData: FormData, allowPartial: boolean) {
    const purchaseCents = parseCents(formData.get('purchasePrice'))
    const capacity = Number(formData.get('capacity'))
    const remainingInput = formData.get('remaining')
    const remaining = allowPartial && remainingInput !== null && remainingInput !== '' ? Number(remainingInput) : capacity
    if (purchaseCents === null || !Number.isInteger(capacity) || capacity < 1 || capacity > 1000) return null
    if (!Number.isInteger(remaining) || remaining < 0 || remaining > capacity) return null
    return { purchaseCents, capacity, remaining }
}

export function summarizeReels(purchases: { capacity: number; remaining: number; purchaseCents: number }[]) {
    if (purchases.length === 0) return { remaining: null, averageCost: null }
    const totals = purchases.reduce((sum, reel) => ({
        remaining: sum.remaining + reel.remaining,
        capacity: sum.capacity + reel.capacity,
        purchaseCents: sum.purchaseCents + reel.purchaseCents,
    }), { remaining: 0, capacity: 0, purchaseCents: 0 })
    return { remaining: totals.remaining, averageCost: totals.purchaseCents / 100 / totals.capacity }
}
