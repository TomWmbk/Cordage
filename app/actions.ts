'use server'

import { db as prisma } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { ActionError, runAction } from '@/lib/action-result'
import { appUrl, sendMail } from '@/lib/mailer'
import { racketReadyEmail } from '@/lib/notifications'
import { customerBalance, customerBalances, parseCents, paymentForJob, paymentSelect, toCents } from '@/lib/customer-balance'
import { claimStockAlert, consumeReel, restoreReel } from '@/lib/reel-inventory'
import { pricedJob, type Transaction } from '@/lib/jobs'
import { canToggleJobStatus, customerDisplayName, customerMatchesSearch, isJobStatusField, matchingCustomers, parseJobInput } from '@/lib/domain'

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

    const matches = allCustomers.filter((customer) => customerMatchesSearch(customer, normalizedInput)).slice(0, 5)
    const jobs = await prisma.racketJob.findMany({
        where: { userId, customerId: { in: matches.map(({ id }) => id) } },
        select: { customerId: true, ...paymentSelect },
    })
    const balances = customerBalances(jobs)
    return matches.map((customer) => ({ ...customer, balanceCents: balances.get(customer.id) ?? 0 }))
}

type JobInput = Extract<ReturnType<typeof parseJobInput>, { ok: true }>['data']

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

    if (matches.length === 0) return transaction.customer.create({ data: { userId, firstName, lastName, ...defaults } })

    const [match] = matches
    return transaction.customer.update({
        where: { id: match.id },
        data: { ...defaults, ...(lastName && !match.lastName ? { lastName } : {}) },
    })
}

function revalidateJobs() {
    revalidatePath('/dashboard')
    revalidatePath('/stats')
    revalidatePath('/stock')
    revalidatePath('/player', 'layout')
    revalidatePath('/clients', 'layout')
}

export async function createJob(formData: FormData) {
    const { id: userId, laborPrice } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseJobInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)
        const { tension, racketBrand, racketModel, stringSource, cost } = parsed.data
        const receivedInput = formData.get('received')
        const receivedCents = receivedInput === null || receivedInput === '' ? 0 : parseCents(receivedInput)
        if (receivedCents === null) throw new ActionError('Montant reçu invalide')

        await prisma.$transaction(async (transaction) => {
            const { standardPrice, price, ...strings } = await pricedJob(transaction, userId, laborPrice, parsed.data)
            const customer = await resolveCustomer(transaction, userId, parsed.data, standardPrice)

            let creditAppliedCents = 0
            if (formData.get('applyCredit') === 'on') {
                const jobs = await transaction.racketJob.findMany({
                    where: { userId, customerId: customer.id },
                    select: paymentSelect,
                })
                creditAppliedCents = Math.min(toCents(price), Math.max(0, customerBalance(jobs)))
                if (creditAppliedCents === 0) throw new ActionError('Ce client n’a plus de crédit disponible pour cette pose.')
            }

            await transaction.racketJob.create({
                data: {
                    userId,
                    customerId: customer.id,
                    tension,
                    racketBrand,
                    racketModel,
                    ...strings,
                    price,
                    receivedCents: receivedCents || null,
                    creditAppliedCents,
                    isPaid: receivedCents + creditAppliedCents >= toCents(price),
                    cost,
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

            const { stringName, standardPrice, price, materialCost, stringReferenceId, ...cross } = await pricedJob(transaction, userId, laborPrice, parsed.data, job.stringReferenceId, job.crossStringReferenceId)
            const customer = await resolveCustomer(transaction, userId, parsed.data, standardPrice)
            const sameString = job.stringSource === stringSource
                && (job.stringReferenceId === stringReferenceId || (job.stringReferenceId === null && job.stringName === stringName))
                && job.crossStringSource === cross.crossStringSource
                && (job.crossStringReferenceId === cross.crossStringReferenceId || (job.crossStringReferenceId === null && job.crossStringName === cross.crossStringName))
            if ((job.reelPurchaseId !== null || job.crossReelPurchaseId !== null) && !sameString) throw new ActionError('Marquez la raquette comme non faite avant de changer son cordage.')
            const hasPayment = job.isPaid || (job.receivedCents ?? 0) > 0 || job.creditAppliedCents > 0
            const lockedPrice = hasPayment || job.isReturned
            const currentDiscount = Math.max(0, toCents(standardPrice) - toCents(job.price))
            const quotedPrice = sameString ? Math.max(0, toCents(job.price) + currentDiscount - toCents(parsed.data.discount)) / 100 : price
            if (lockedPrice && customer.id !== job.customerId) throw new ActionError('Ce cordage figure déjà sur le solde de ce client.')

            await transaction.racketJob.update({
                where: { id: job.id },
                data: {
                    customerId: customer.id,
                    tension,
                    racketBrand,
                    racketModel,
                    materialCost: sameString ? job.materialCost : materialCost,
                    stringReferenceId,
                    price: lockedPrice ? job.price : quotedPrice,
                    isPaid: lockedPrice ? job.isPaid : toCents(quotedPrice) === 0,
                    stringName,
                    stringSource,
                    ...cross,
                },
            })
        })

        revalidateJobs()
    })
}

type ReadyNotification = 'sent' | 'failed' | 'none'

async function notifyRacketReady(
    userId: number,
    job: { id: number; racketBrand: string; racketModel: string | null; stringName: string | null; crossStringName: string | null; tension: string; price: number; isPaid: boolean; isReturned: boolean; receivedCents: number | null; creditAppliedCents: number },
    customer: { firstName: string; email: string | null },
    stringer: { username: string; email: string | null },
): Promise<ReadyNotification> {
    if (!customer.email) return 'none'

    // Réserve l'envoi avant d'écrire : deux clics rapprochés n'envoient qu'un seul e-mail.
    const claimed = await prisma.racketJob.updateMany({
        where: { id: job.id, userId, readyNotifiedAt: null },
        data: { readyNotifiedAt: new Date() },
    })
    if (claimed.count === 0) return 'none'

    const { subject, text } = racketReadyEmail({ ...job, price: paymentForJob(job).dueCents / 100, customerFirstName: customer.firstName, atelierName: stringer.username, canReply: Boolean(stringer.email) })
    const sent = await sendMail({ to: customer.email, subject, text, senderName: stringer.username, replyTo: stringer.email })
    if (!sent) await prisma.racketJob.updateMany({ where: { id: job.id, userId }, data: { readyNotifiedAt: null } })
    return sent ? 'sent' : 'failed'
}

export async function setJobPayment(jobId: number, formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new ActionError('Cordage invalide')
        const receivedCents = parseCents(formData.get('received'))
        if (receivedCents === null) throw new ActionError('Montant reçu invalide')

        await prisma.$transaction(async (transaction) => {
            const job = await transaction.racketJob.findFirst({ where: { id: jobId, userId } })
            if (!job) throw new ActionError('Cordage introuvable')
            await transaction.racketJob.update({
                where: { id: job.id },
                data: { receivedCents, isPaid: receivedCents + job.creditAppliedCents >= toCents(job.price) },
            })
        })

        revalidateJobs()
    })
}

export async function toggleJobStatus(jobId: number, field: unknown, enabled: boolean) {
    const stringer = await requireRole('stringer')
    const userId = stringer.id

    return runAction(async () => {
        if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new ActionError('Cordage invalide')
        if (!isJobStatusField(field) || typeof enabled !== 'boolean') throw new ActionError('Statut invalide')

        const { job, alerts } = await prisma.$transaction(async (transaction) => {
            const job = await transaction.racketJob.findFirst({
                where: { id: jobId, userId },
                include: { customer: { select: { firstName: true, email: true, player: { select: { email: true } } } } },
            })
            if (!job) throw new ActionError('Cordage introuvable')
            if (job[field] === enabled) return { job: null, alerts: [] }
            if (!canToggleJobStatus(job, field)) {
                if (field === 'isReturned') throw new ActionError('La raquette doit être faite avant d’être rendue')
                throw new ActionError('La raquette doit être marquée non rendue avant d’annuler sa réalisation')
            }

            if (field === 'isPaid') {
                const { receivedCents, dueCents, creditCents } = paymentForJob(job)
                if (!enabled && creditCents >= toCents(job.price) && creditCents > 0) {
                    throw new ActionError('Cette pose est déjà couverte par le crédit du client.')
                }
                await transaction.racketJob.update({
                    where: { id: job.id },
                    data: { isPaid: enabled, receivedCents: enabled ? receivedCents + dueCents : 0 },
                })
                return { job: null, alerts: [] }
            }

            if (field === 'isReturned') {
                await transaction.racketJob.update({ where: { id: job.id }, data: { isReturned: enabled } })
                return { job: null, alerts: [] }
            }

            const consumed = enabled && job.stringSource === 'shop'
                ? await consumeReel(transaction, userId, job.stringReferenceId)
                : null
            const crossConsumed = enabled && job.crossStringSource === 'shop'
                ? await consumeReel(transaction, userId, job.crossStringReferenceId)
                : null
            if (!enabled && job.reelPurchaseId !== null) await restoreReel(transaction, job.reelPurchaseId)
            if (!enabled && job.crossReelPurchaseId !== null) await restoreReel(transaction, job.crossReelPurchaseId)
            const crossCost = job.crossStringSource === 'player' ? 0 : crossConsumed?.materialCost ?? null
            const mainsCost = job.stringSource === 'player' ? 0 : consumed?.materialCost ?? null
            // Sans bobine suivie, on garde le coût estimé à la saisie.
            const materialCost = !job.crossStringSource
                ? consumed?.materialCost
                : mainsCost !== null && crossCost !== null && (consumed || crossConsumed) ? (mainsCost + crossCost) / 2 : undefined
            await transaction.racketJob.update({
                where: { id: job.id },
                data: {
                    isDone: enabled,
                    reelPurchaseId: consumed?.reelPurchaseId ?? null,
                    crossReelPurchaseId: crossConsumed?.reelPurchaseId ?? null,
                    ...(materialCost !== undefined ? { materialCost } : {}),
                },
            })
            const alerts = stringer.email ? [
                consumed && job.stringReferenceId !== null ? await claimStockAlert(transaction, job.stringReferenceId) : null,
                crossConsumed && job.crossStringReferenceId !== null ? await claimStockAlert(transaction, job.crossStringReferenceId) : null,
            ].filter((alert) => alert !== null) : []
            return { job: enabled ? job : null, alerts }
        })

        const [notification] = await Promise.all([
            job ? notifyRacketReady(userId, job, { firstName: job.customer.firstName, email: job.customer.email ?? job.customer.player?.email ?? null }, stringer) : 'none' as const,
            ...alerts.map((alert) => stringer.email ? sendMail({
                to: stringer.email,
                senderName: 'Cordage',
                subject: `Stock bas · ${alert.name}`,
                text: `Stock de ${alert.name} : ${alert.remaining} pose(s) restante(s). Pensez à réapprovisionner votre atelier.

${appUrl()}/stock`,
            }).then(async (sent) => {
                if (!sent) await prisma.stringReference.updateMany({
                    where: { id: alert.referenceId, userId, lowStockNotifiedAt: alert.claimedAt },
                    data: { lowStockNotifiedAt: null },
                })
            }) : undefined),
        ])

        revalidateJobs()
        return { notification }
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
