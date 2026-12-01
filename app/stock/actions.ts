'use server'

import { db as prisma } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { parseStringReferenceInput } from '@/lib/domain'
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
        },
    })
}

export async function createStringReference(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseStringReferenceInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        await prisma.stringReference.create({
            data: {
                userId,
                ...parsed.data,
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
            data: parsed.data,
        })
        if (count === 0) throw new ActionError('Référence introuvable')

        revalidateStock()
    })
}

export async function deleteStringReference(id: number) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(id) || id <= 0) throw new ActionError('Référence invalide')

        const { count } = await prisma.stringReference.deleteMany({ where: { id, userId } })
        if (count === 0) throw new ActionError('Référence introuvable')

        revalidateStock()
    })
}

function revalidateStock() {
    revalidatePath('/stock')
    revalidatePath('/dashboard')
}
