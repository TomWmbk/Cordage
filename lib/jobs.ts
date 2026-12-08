import { db as prisma } from './db'
import { ActionError } from './action-result'
import { availableStringReference } from './reel-stock'
import { calculateJobPrice, type StringSource } from './domain'

export type Transaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

type StringChoice = { stringSource: StringSource; stringId: number | null; playerStringName: string | null; discount: number }

export async function pricedJob(transaction: Transaction, userId: number, laborPrice: number, input: StringChoice, currentReferenceId: number | null = null) {
    const { stringSource, stringId, playerStringName, discount } = input
    // Une pose existante peut garder son cordage même s'il n'est plus en stock.
    const selectedString = stringSource === 'player' || stringId === null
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

    if (stringSource === 'shop' && !selectedString) throw new ActionError('Ce cordage n’est plus disponible : choisissez-en un autre')

    const stringName = stringSource === 'player'
        ? playerStringName || 'Bobine du joueur'
        : selectedString
            ? [selectedString.brand, selectedString.model, selectedString.gauge].filter(Boolean).join(' ')
            : null
    const currentReel = selectedString?.purchases[0]
    const estimatedCost = selectedString?.reelCost != null && selectedString.jobsPerReel
        ? selectedString.reelCost / selectedString.jobsPerReel
        : null
    const pricing = { laborPrice, stringPrice: selectedString?.price ?? null, stringSource }

    return {
        stringName,
        materialCost: stringSource === 'player' ? 0 : currentReel ? currentReel.purchaseCents / 100 / currentReel.capacity : estimatedCost,
        stringReferenceId: stringSource === 'shop' ? stringId : null,
        standardPrice: calculateJobPrice({ ...pricing, discount: 0 }),
        price: calculateJobPrice({ ...pricing, discount }),
    }
}
