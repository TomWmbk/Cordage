'use server'

import { db as prisma } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { parseStringReferenceInput } from '@/lib/domain'
import { parseReelInput, reelSelect } from '@/lib/reel-stock'
import { resetStockAlert } from '@/lib/reel-inventory'
import { ActionError, runAction } from '@/lib/action-result'

const REEL_ERROR = 'Vérifiez le prix d’achat et les longueurs de la bobine, en mètres (la longueur restante ne peut pas dépasser la longueur totale).'

export async function getStringReferences() {
    const { id: userId } = await requireRole('stringer')

    return prisma.stringReference.findMany({
        where: { userId },
        orderBy: { brand: 'asc' },
        select: {
            id: true,
            brand: true,
            model: true,
            sport: true,
            gauge: true,
            price: true,
            reelCost: true,
            jobsPerReel: true,
            type: true,
            isInStock: true,
            lowStockEmail: true,
            lowStockPoses: true,
            purchases: { orderBy: { id: 'asc' }, select: reelSelect },
        },
    })
}

export async function createStringReference(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseStringReferenceInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const withReel = Boolean(formData.get('purchasePrice') || formData.get('length'))
        const purchase = withReel ? parseReelInput(formData) : null
        if (withReel && !purchase) throw new ActionError(REEL_ERROR)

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

        const purchase = parseReelInput(formData)
        if (!purchase) throw new ActionError(REEL_ERROR)

        await prisma.$transaction(async (transaction) => {
            const reference = await transaction.stringReference.findFirst({ where: { id: referenceId, userId }, select: { id: true } })
            if (!reference) throw new ActionError('Référence introuvable')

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

// Corrige une bobine mal saisie ou remesurée. Le coût des poses déjà faites ne change pas.
export async function updateReelPurchase(referenceId: number, reelId: number, formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (![referenceId, reelId].every((id) => Number.isSafeInteger(id) && id > 0)) throw new ActionError('Bobine invalide')
        const reel = parseReelInput(formData)
        if (!reel) throw new ActionError(REEL_ERROR)

        await prisma.$transaction(async (transaction) => {
            const { count } = await transaction.reelPurchase.updateMany({
                where: { id: reelId, stringReferenceId: referenceId, stringReference: { userId } },
                data: reel,
            })
            if (count === 0) throw new ActionError('Bobine introuvable')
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
                    remainingCm: { equals: transaction.reelPurchase.fields.lengthCm },
                    jobs: { none: {} },
                    crossJobs: { none: {} },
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
