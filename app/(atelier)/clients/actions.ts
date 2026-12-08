'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { db } from '@/lib/db'
import { ActionError, runAction } from '@/lib/action-result'
import { parseCustomerInput } from '@/lib/domain'

function parseCustomerId(customerId: number) {
    if (!Number.isSafeInteger(customerId) || customerId <= 0) throw new ActionError('Client invalide')
    return customerId
}

export async function updateCustomer(customerId: number, formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseCustomerInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const { count } = await db.customer.updateMany({
            where: { id: parseCustomerId(customerId), userId },
            data: parsed.data,
        })
        if (count === 0) throw new ActionError('Client introuvable')

        revalidatePath('/clients', 'layout')
        revalidatePath('/dashboard')
    })
}

export async function deleteCustomer(customerId: number) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const id = parseCustomerId(customerId)
        const { count } = await db.$transaction(async (transaction) => {
            await transaction.racketJob.deleteMany({ where: { customerId: id, userId } })
            return transaction.customer.deleteMany({ where: { id, userId } })
        })
        if (count === 0) throw new ActionError('Client introuvable')

        revalidatePath('/clients', 'layout')
        revalidatePath('/dashboard')
        revalidatePath('/stats')
    })
}
