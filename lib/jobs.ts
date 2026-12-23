import { db as prisma } from './db'
import { ActionError } from './action-result'
import { availableStringReference } from './reel-stock'
import { calculateJobPrice, type CrossString, type StringSource } from './domain'

export type Transaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

type StringChoice = { stringSource: StringSource; stringId: number | null; playerStringName: string | null; discount: number; cross?: CrossString | null }

// Une pose existante peut garder son cordage même s'il n'est plus en stock.
async function loadString(transaction: Transaction, userId: number, choice: CrossString, currentReferenceId: number | null) {
    const { stringSource, stringId, playerStringName } = choice
    const reference = stringSource === 'player' || stringId === null
        ? null
        : await transaction.stringReference.findFirst({
            where: { id: stringId, userId, ...(stringId === currentReferenceId ? {} : availableStringReference) },
            select: {
                brand: true, model: true, gauge: true, price: true, reelCost: true, jobsPerReel: true,
                purchases: {
                    where: { remaining: { gt: 0 } },
                    orderBy: { id: 'asc' },
                    take: 1,
                    select: { purchaseCents: true, capacity: true },
                },
            },
        })
    if (stringSource === 'shop' && !reference) throw new ActionError('Ce cordage n’est plus disponible : choisissez-en un autre')

    const reel = reference?.purchases[0]
    const estimatedCost = reference?.reelCost != null && reference.jobsPerReel ? reference.reelCost / reference.jobsPerReel : null
    return {
        name: stringSource === 'player'
            ? playerStringName || 'Bobine du joueur'
            : reference ? [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') : null,
        price: reference?.price ?? null,
        materialCost: stringSource === 'player' ? 0 : reel ? reel.purchaseCents / 100 / reel.capacity : estimatedCost,
        referenceId: stringSource === 'shop' ? stringId : null,
    }
}

export async function pricedJob(
    transaction: Transaction,
    userId: number,
    laborPrice: number,
    input: StringChoice,
    currentReferenceId: number | null = null,
    currentCrossReferenceId: number | null = null,
) {
    const { stringSource, discount, cross = null } = input
    const mains = await loadString(transaction, userId, input, currentReferenceId)
    const crosses = cross ? await loadString(transaction, userId, cross, currentCrossReferenceId) : null
    const pricing = {
        laborPrice,
        stringPrice: mains.price,
        stringSource,
        cross: cross && crosses ? { stringPrice: crosses.price, stringSource: cross.stringSource } : null,
    }
    const materialCost = !crosses
        ? mains.materialCost
        : mains.materialCost === null || crosses.materialCost === null ? null : (mains.materialCost + crosses.materialCost) / 2

    return {
        stringName: mains.name,
        materialCost,
        stringReferenceId: mains.referenceId,
        crossStringSource: cross?.stringSource ?? null,
        crossStringName: crosses?.name ?? null,
        crossStringReferenceId: crosses?.referenceId ?? null,
        standardPrice: calculateJobPrice({ ...pricing, discount: 0 }),
        price: calculateJobPrice({ ...pricing, discount }),
    }
}
