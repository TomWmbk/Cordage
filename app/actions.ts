'use server'

import { db as prisma } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { ActionError, runAction } from '@/lib/action-result'
import { calculateJobPrice, canToggleJobStatus, customerDisplayName, customerMatchesSearch, isJobStatusField, matchingCustomers, parseJobInput } from '@/lib/domain'

export async function getCustomers(query: string) {
    const normalizedInput = query.trim().slice(0, 80)
    if (!normalizedInput) return []

    const { id: userId } = await requireRole('stringer')

    const allCustomers = await prisma.customer.findMany({
        where: { userId },
        orderBy: { firstName: 'asc' },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            sport: true,
            defaultTension: true,
        },
    })

    return allCustomers
        .filter((customer) => customerMatchesSearch(customer, normalizedInput))
        .slice(0, 5)
}

type Transaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
type JobInput = Extract<ReturnType<typeof parseJobInput>, { ok: true }>['data']

async function pricedJob(transaction: Transaction, userId: number, laborPrice: number, input: JobInput, currentReferenceId: number | null = null) {
    const { stringSource, stringId, playerStringName, discount } = input
    // Une pose existante peut garder son cordage même s'il n'est plus en stock.
    const selectedString = stringSource === 'player' || stringId === null
        ? null
        : await transaction.stringReference.findFirst({
            where: { id: stringId, userId, ...(stringId === currentReferenceId ? {} : { isInStock: true }) },
            select: { brand: true, model: true, gauge: true, price: true, reelCost: true, jobsPerReel: true },
        })

    if (stringSource === 'shop' && !selectedString) throw new ActionError('Ce cordage n’est plus disponible : choisissez-en un autre')

    const stringName = stringSource === 'player'
        ? playerStringName || 'Bobine du joueur'
        : selectedString
            ? [selectedString.brand, selectedString.model, selectedString.gauge].filter(Boolean).join(' ')
            : null
    const pricing = { laborPrice, stringPrice: selectedString?.price ?? null, stringSource }

    return {
        stringName,
        materialCost: stringSource === 'player' ? 0 : selectedString?.reelCost != null && selectedString.jobsPerReel ? selectedString.reelCost / selectedString.jobsPerReel : null,
        stringReferenceId: stringSource === 'shop' ? stringId : null,
        standardPrice: calculateJobPrice({ ...pricing, discount: 0 }),
        price: calculateJobPrice({ ...pricing, discount }),
    }
}

async function resolveCustomer(transaction: Transaction, userId: number, input: JobInput, standardPrice: number) {
    const { customerId, firstName, lastName, sport, tension } = input
    const defaults = { sport, defaultTension: tension, defaultPrice: standardPrice }

    if (customerId !== null) {
        const customer = await transaction.customer.findFirst({ where: { id: customerId, userId }, select: { id: true } })
        if (!customer) throw new ActionError('Client introuvable')
        return transaction.customer.update({ where: { id: customer.id }, data: defaults })
    }

    const candidates = await transaction.customer.findMany({
        where: { userId },
        select: { id: true, firstName: true, lastName: true },
    })
    const matches = matchingCustomers(candidates, firstName, lastName)

    if (matches.length > 1) {
        throw new ActionError(`Plusieurs clients s’appellent ${customerDisplayName({ firstName, lastName })} : choisissez le bon dans la liste ou précisez le nom`)
    }

    return matches.length === 1
        ? transaction.customer.update({ where: { id: matches[0].id }, data: defaults })
        : transaction.customer.create({ data: { userId, firstName, lastName, ...defaults } })
}

function revalidateJobs() {
    revalidatePath('/dashboard')
    revalidatePath('/stats')
    revalidatePath('/clients', 'layout')
}

export async function createJob(formData: FormData) {
    const { id: userId, laborPrice } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseJobInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)
        const { tension, racketBrand, racketModel, stringSource, cost } = parsed.data

        await prisma.$transaction(async (transaction) => {
            const { stringName, standardPrice, price, materialCost, stringReferenceId } = await pricedJob(transaction, userId, laborPrice, parsed.data)
            const customer = await resolveCustomer(transaction, userId, parsed.data, standardPrice)

            await transaction.racketJob.create({
                data: {
                    userId,
                    customerId: customer.id,
                    tension,
                    racketBrand,
                    racketModel,
                    materialCost,
                    stringReferenceId,
                    price,
                    cost,
                    stringName,
                    stringSource,
                },
            })
        })

        revalidateJobs()
    })
}

export async function updateJob(jobId: number, formData: FormData) {
    const { id: userId, laborPrice } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new ActionError('Cordage invalide')
        const parsed = parseJobInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)
        const { tension, racketBrand, racketModel, stringSource } = parsed.data

        await prisma.$transaction(async (transaction) => {
            const job = await transaction.racketJob.findFirst({ where: { id: jobId, userId } })
            if (!job) throw new ActionError('Cordage introuvable')

            const { stringName, standardPrice, price, materialCost, stringReferenceId } = await pricedJob(transaction, userId, laborPrice, parsed.data, job.stringReferenceId)
            const customer = await resolveCustomer(transaction, userId, parsed.data, standardPrice)

            await transaction.racketJob.update({
                where: { id: job.id },
                data: {
                    customerId: customer.id,
                    tension,
                    racketBrand,
                    racketModel,
                    materialCost: job.stringReferenceId === stringReferenceId && job.stringSource === stringSource ? job.materialCost : materialCost,
                    stringReferenceId,
                    price,
                    stringName,
                    stringSource,
                },
            })
        })

        revalidateJobs()
    })
}

export async function toggleJobStatus(jobId: number, field: unknown) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new ActionError('Cordage invalide')
        if (!isJobStatusField(field)) throw new ActionError('Statut invalide')

        const job = await prisma.racketJob.findFirst({ where: { id: jobId, userId } })
        if (!job) throw new ActionError('Cordage introuvable')
        if (!canToggleJobStatus(job, field)) {
            if (field === 'isReturned') throw new ActionError('La raquette doit être faite avant d’être rendue')
            throw new ActionError('La raquette doit être marquée non rendue avant d’annuler sa réalisation')
        }

        await prisma.racketJob.update({
            where: { id: job.id },
            data: { [field]: !job[field] },
        })

        revalidateJobs()
    })
}

export async function deleteJob(jobId: number) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new ActionError('Cordage invalide')

        const { count } = await prisma.racketJob.deleteMany({ where: { id: jobId, userId } })
        if (count === 0) throw new ActionError('Cordage introuvable')

        revalidateJobs()
    })
}

export async function exportData() {
    const { id: userId } = await requireRole('stringer')

    return prisma.customer.findMany({
        where: { userId },
        include: {
            jobs: true
        }
    })
}
