import { ActionError } from './action-result.ts'
import type { Transaction } from './jobs'
import { stringDisplayName } from './domain.ts'
import { cutCost, posesLeft } from './reel-stock.ts'
import { formatMetres, lengthsBySport, poseLength } from './string-lengths.ts'

export async function loadLengths(client: Transaction, userId: number) {
    return lengthsBySport(await client.stringingLength.findMany({ where: { userId } }))
}

async function remainingPoses(transaction: Transaction, referenceId: number) {
    const reference = await transaction.stringReference.findUniqueOrThrow({
        where: { id: referenceId },
        select: { userId: true, sport: true, brand: true, model: true, gauge: true, lowStockPoses: true, user: { select: { lowStockPoses: true } }, purchases: { select: { remainingCm: true } } },
    })
    const poseCm = poseLength(await loadLengths(transaction, reference.userId), reference.sport)
    return {
        name: stringDisplayName(reference),
        threshold: reference.lowStockPoses ?? reference.user.lowStockPoses,
        poses: posesLeft(reference.purchases, poseCm),
        remainingCm: reference.purchases.reduce((sum, reel) => sum + reel.remainingCm, 0),
    }
}

export async function resetStockAlert(transaction: Transaction, referenceId: number) {
    const { poses, threshold } = await remainingPoses(transaction, referenceId)
    if (poses >= threshold) {
        await transaction.stringReference.update({ where: { id: referenceId }, data: { lowStockNotifiedAt: null } })
    }
}

// Coupe la longueur sur la plus ancienne bobine qui en a assez. null : stock non suivi.
export async function consumeReel(transaction: Transaction, userId: number, referenceId: number | null, cutCm: number) {
    if (referenceId === null) return null
    const reference = await transaction.stringReference.findFirst({
        where: { id: referenceId, userId },
        select: { brand: true, model: true, purchases: { orderBy: { id: 'asc' } } },
    })
    if (!reference?.purchases.length) return null
    const reel = reference.purchases.find(({ remainingCm }) => remainingCm >= cutCm)
    if (!reel) {
        const longest = Math.max(...reference.purchases.map(({ remainingCm }) => remainingCm))
        throw new ActionError(`${reference.brand} ${reference.model} : il faut ${formatMetres(cutCm)} et il reste ${formatMetres(longest)} sur la bobine. Ajoutez une bobine ou corrigez sa longueur dans Stock.`)
    }

    const { count } = await transaction.reelPurchase.updateMany({
        where: { id: reel.id, remainingCm: { gte: cutCm } },
        data: { remainingCm: { decrement: cutCm } },
    })
    if (count === 0) throw new ActionError('Le stock a changé. Réessayez.')

    return { reelPurchaseId: reel.id, cutCm, materialCost: cutCost(reel, cutCm) }
}

// Remet sur les bobines ce que la pose avait pris.
export async function restoreReels(transaction: Transaction, job: {
    reelPurchaseId: number | null
    reelCm: number | null
    crossReelPurchaseId: number | null
    crossReelCm: number | null
}) {
    for (const [reelId, cutCm] of [[job.reelPurchaseId, job.reelCm], [job.crossReelPurchaseId, job.crossReelCm]]) {
        if (reelId === null || cutCm === null) continue
        const reel = await transaction.reelPurchase.findUniqueOrThrow({ where: { id: reelId } })
        // La bobine a pu être corrigée entre-temps : jamais plus que sa longueur.
        await transaction.reelPurchase.update({
            where: { id: reelId },
            data: { remainingCm: Math.min(reel.lengthCm, reel.remainingCm + cutCm) },
        })
        await resetStockAlert(transaction, reel.stringReferenceId)
    }
}

export async function claimStockAlert(transaction: Transaction, referenceId: number) {
    const { name, poses, threshold, remainingCm } = await remainingPoses(transaction, referenceId)
    if (poses >= threshold) return null

    const claimedAt = new Date()
    const { count } = await transaction.stringReference.updateMany({
        where: { id: referenceId, lowStockEmail: true, lowStockNotifiedAt: null },
        data: { lowStockNotifiedAt: claimedAt },
    })
    return count === 0 ? null : { referenceId, claimedAt, name, poses, remainingCm }
}
