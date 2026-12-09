'use server'

import { db as prisma } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { parseStringReferenceInput } from '@/lib/domain'
import { parseReelPurchase, reelSelect } from '@/lib/reel-stock'
import { resetStockAlert } from '@/lib/reel-inventory'
import { ActionError, runAction } from '@/lib/action-result'

export async function getStringReferences() {
    const { id: userId } = await requireRole('stringer')

    return prisma.stringReference.findMany({
        where: { userId },
        orderBy: { brand: 'asc' },
        select: {
            id: true,
            brand: true,
            model: true,
            gauge: true,
            price: true,
            reelCost: true,
            jobsPerReel: true,
            type: true,
            isInStock: true,
            lowStockEmail: true,
            purchases: { orderBy: { id: 'asc' }, select: reelSelect },
        },
    })
}

export async function createStringReference(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseStringReferenceInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const purchase = parsed.data.reelCost !== null && parsed.data.jobsPerReel !== null
            ? { purchaseCents: Math.round(parsed.data.reelCost * 100), capacity: parsed.data.jobsPerReel, remaining: parsed.data.jobsPerReel }
            : null

        await prisma.stringReference.create({
            data: {
                userId,
                ...parsed.data,
                lowStockEmail: formData.get('lowStockEmail') === 'on',
                ...(purchase ? { purchases: { create: purchase } } : {}),
            }
        })

        revalidateStock()
    })
}

export async function updateStringReference(id: number, formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(id) || id <= 0) throw new ActionError('Référence invalide')
        const parsed = parseStringReferenceInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const { count } = await prisma.stringReference.updateMany({
            where: { id, userId },
            data: { ...parsed.data, lowStockEmail: formData.get('lowStockEmail') === 'on' },
        })
        if (count === 0) throw new ActionError('Référence introuvable')

        revalidateStock()
    })
}

export async function deleteStringReference(id: number) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(id) || id <= 0) throw new ActionError('Référence invalide')

        await prisma.$transaction(async (transaction) => {
            const reference = await transaction.stringReference.findFirst({
                where: { id, userId },
                select: { _count: { select: { purchases: true } } },
            })
            if (!reference) throw new ActionError('Référence introuvable')
            if (reference._count.purchases) throw new ActionError('Cette référence a un historique d’achats. Désactivez-la depuis Modifier.')
            await transaction.stringReference.delete({ where: { id } })
        })

        revalidateStock()
    })
}

export async function addReelPurchase(referenceId: number, formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(referenceId) || referenceId <= 0) throw new ActionError('Référence invalide')

        await prisma.$transaction(async (transaction) => {
            const reference = await transaction.stringReference.findFirst({
                where: { id: referenceId, userId },
                select: { _count: { select: { purchases: true } } },
            })
            if (!reference) throw new ActionError('Référence introuvable')

            const purchase = parseReelPurchase(formData, reference._count.purchases === 0)
            if (!purchase) throw new ActionError('Vérifiez le prix d’achat, la capacité de la bobine et les poses restantes.')

            await transaction.reelPurchase.create({ data: { stringReferenceId: referenceId, ...purchase } })
            await transaction.stringReference.update({
                where: { id: referenceId },
                data: { isInStock: true },
            })
            await resetStockAlert(transaction, referenceId)
        })

        revalidateStock()
    })
}

export async function cancelReelPurchase(referenceId: number, reelId: number) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (![referenceId, reelId].every((id) => Number.isSafeInteger(id) && id > 0)) {
            throw new ActionError('Bobine invalide')
        }

        await prisma.$transaction(async (transaction) => {
            const { count } = await transaction.reelPurchase.deleteMany({
                where: {
                    id: reelId,
                    stringReferenceId: referenceId,
                    stringReference: { userId },
                    remaining: { equals: transaction.reelPurchase.fields.capacity },
                    jobs: { none: {} },
                },
            })
            if (count === 0) throw new ActionError('Cette bobine a déjà servi ou n’existe plus. Actualisez le stock.')

            await transaction.stringReference.updateMany({
                where: { id: referenceId, userId, purchases: { none: {} } },
                data: { isInStock: false, lowStockNotifiedAt: null },
            })
        })

        revalidateStock()
    })
}

function revalidateStock() {
    revalidatePath('/stock')
    revalidatePath('/dashboard')
    revalidatePath('/player/demande')
}
