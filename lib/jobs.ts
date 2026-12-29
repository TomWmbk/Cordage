import { db as prisma } from './db'
import { ActionError } from './action-result'
import { availableStringReference, cutCost } from './reel-stock'
import { loadLengths } from './reel-inventory'
import { cutsFor } from './string-lengths'
import { calculateJobPrice, type CrossString, type Sport } from './domain'

export type Transaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

type StringChoice = CrossString & { sport: Sport; discount: number; cross?: CrossString | null }

// Une pose existante peut garder son cordage même s'il n'est plus en stock.
async function loadString(transaction: Transaction, userId: number, choice: CrossString, cutCm: number, fullCm: number, currentReferenceId: number | null) {
    const { stringSource, stringId, playerStringName } = choice
    const reference = stringSource === 'player' || stringId === null
        ? null
        : await transaction.stringReference.findFirst({
            where: { id: stringId, userId, ...(stringId === currentReferenceId ? {} : availableStringReference(cutCm)) },
            select: {
                brand: true, model: true, gauge: true, price: true, reelCost: true, jobsPerReel: true,
                purchases: {
                    where: { remainingCm: { gte: cutCm } },
                    orderBy: { id: 'asc' },
                    take: 1,
                    select: { purchaseCents: true, lengthCm: true },
                },
            },
        })
    if (stringSource === 'shop' && !reference) throw new ActionError('Il ne reste pas assez de ce cordage, ou il n’est plus en vente : choisissez-en un autre')

    const reel = reference?.purchases[0]
    const estimatedCost = reference?.reelCost != null && reference.jobsPerReel ? reference.reelCost / reference.jobsPerReel * cutCm / fullCm : null
    return {
        name: stringSource === 'player'
            ? playerStringName || 'Bobine du joueur'
            : reference ? [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') : null,
        price: reference?.price ?? null,
        materialCost: stringSource === 'player' ? 0 : reel ? cutCost(reel, cutCm) : estimatedCost,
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
    const { sport, stringSource, discount, cross = null } = input
    const cuts = cutsFor(await loadLengths(transaction, userId), sport, Boolean(cross))
    const mains = await loadString(transaction, userId, input, cuts.mainsCm, cuts.fullCm, currentReferenceId)
    const crosses = cross ? await loadString(transaction, userId, cross, cuts.crossesCm, cuts.fullCm, currentCrossReferenceId) : null
    const pricing = {
        laborPrice,
        stringPrice: mains.price,
        stringSource,
        cross: cross && crosses ? { stringPrice: crosses.price, stringSource: cross.stringSource } : null,
    }
    const materialCost = !crosses
        ? mains.materialCost
        : mains.materialCost === null || crosses.materialCost === null ? null : mains.materialCost + crosses.materialCost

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
