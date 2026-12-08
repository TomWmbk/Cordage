import { ActionError } from './action-result.ts'
import type { Transaction } from './jobs'
import { LOW_STOCK } from './reel-stock.ts'

export async function resetStockAlert(transaction: Transaction, referenceId: number) {
    const { _sum } = await transaction.reelPurchase.aggregate({
        where: { stringReferenceId: referenceId },
        _sum: { remaining: true },
    })
    if ((_sum.remaining ?? 0) >= LOW_STOCK) {
        await transaction.stringReference.update({ where: { id: referenceId }, data: { lowStockNotifiedAt: null } })
    }
}

export async function consumeReel(transaction: Transaction, userId: number, referenceId: number | null) {
    if (referenceId === null) return null
    const reference = await transaction.stringReference.findFirst({
        where: { id: referenceId, userId },
        select: { _count: { select: { purchases: true } } },
    })
    if (!reference?._count.purchases) return null
    const activeReel = await transaction.reelPurchase.findFirst({
        where: { stringReferenceId: referenceId, remaining: { gt: 0 } },
        orderBy: { id: 'asc' },
    })
    if (!activeReel) throw new ActionError('Ce cordage est épuisé. Réapprovisionnez le stock avant de valider la pose.')

    const { count } = await transaction.reelPurchase.updateMany({
        where: { id: activeReel.id, remaining: { gt: 0 } },
        data: { remaining: { decrement: 1 } },
    })
    if (count === 0) throw new ActionError('Le stock a changé. Réessayez.')

    return {
        reelPurchaseId: activeReel.id,
        materialCost: activeReel.purchaseCents / 100 / activeReel.capacity,
    }
}

export async function restoreReel(transaction: Transaction, reelPurchaseId: number) {
    const reel = await transaction.reelPurchase.update({
        where: { id: reelPurchaseId },
        data: { remaining: { increment: 1 } },
        select: { stringReferenceId: true },
    })
    await resetStockAlert(transaction, reel.stringReferenceId)
}

export async function claimStockAlert(transaction: Transaction, referenceId: number) {
    const { _sum } = await transaction.reelPurchase.aggregate({
        where: { stringReferenceId: referenceId },
        _sum: { remaining: true },
    })
    const remaining = _sum.remaining ?? 0
    if (remaining >= LOW_STOCK) return null

    const claimedAt = new Date()
    const { count } = await transaction.stringReference.updateMany({
        where: { id: referenceId, lowStockEmail: true, lowStockNotifiedAt: null },
        data: { lowStockNotifiedAt: claimedAt },
    })
    if (count === 0) return null
    const reference = await transaction.stringReference.findUniqueOrThrow({
        where: { id: referenceId },
        select: { brand: true, model: true, gauge: true },
    })
    return { referenceId, claimedAt, remaining, name: [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') }
}
