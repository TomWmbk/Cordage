'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { db } from '@/lib/db'
import { ActionError, runAction } from '@/lib/action-result'
import { pricedJob } from '@/lib/jobs'
import { SPORTS, type Sport, parseUserReference } from '@/lib/domain'
import { appUrl, notify } from '@/lib/mailer'
import { linkRequestEmail, stringingDecisionEmail } from '@/lib/notifications'

function parseId(value: number, error: string) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new ActionError(error)
    return value
}

function revalidateRequests() {
    revalidatePath('/demandes')
    revalidatePath('/dashboard')
    revalidatePath('/clients', 'layout')
    revalidatePath('/player', 'layout')
}

// Le cordeur rattache le client à une fiche existante ou en crée une nouvelle.
export async function acceptLinkRequest(requestId: number, formData: FormData) {
    const { id: stringerId } = await requireRole('stringer')

    return runAction(async () => {
        const id = parseId(requestId, 'Demande invalide')
        const target = formData.get('customerId')
        const sport = formData.get('sport')

        await db.$transaction(async (transaction) => {
            const request = await transaction.linkRequest.findFirst({
                where: { id, stringerId, initiatedBy: 'player' },
                include: { player: { select: { id: true, username: true, firstName: true, lastName: true, email: true, phone: true } } },
            })
            if (!request) throw new ActionError('Demande introuvable')
            const { player } = request

            if (target === 'new') {
                if (typeof sport !== 'string' || !SPORTS.includes(sport as Sport)) throw new ActionError('Choisissez le sport du client')
                await transaction.customer.create({
                    data: {
                        userId: stringerId,
                        playerId: player.id,
                        firstName: player.firstName ?? player.username,
                        lastName: player.lastName,
                        email: player.email,
                        phone: player.phone,
                        sport,
                    },
                })
            } else {
                const customerId = Number(target)
                const customer = Number.isSafeInteger(customerId) && customerId > 0
                    ? await transaction.customer.findFirst({ where: { id: customerId, userId: stringerId } })
                    : null
                if (!customer) throw new ActionError('Choisissez la fiche du client')
                if (customer.playerId !== null) throw new ActionError('Cette fiche est déjà liée à un autre compte')
                await transaction.customer.update({
                    where: { id: customer.id },
                    data: {
                        playerId: player.id,
                        email: customer.email ?? player.email,
                        phone: customer.phone ?? player.phone,
                        lastName: customer.lastName ?? player.lastName,
                    },
                })
            }
            await transaction.linkRequest.delete({ where: { id: request.id } })
        })
        revalidateRequests()
    })
}

export async function declineLinkRequest(requestId: number) {
    const { id: stringerId } = await requireRole('stringer')

    return runAction(async () => {
        await db.linkRequest.deleteMany({ where: { id: parseId(requestId, 'Demande invalide'), stringerId, initiatedBy: 'player' } })
        revalidateRequests()
    })
}

export async function inviteClient(customerId: number, formData: FormData) {
    const stringer = await requireRole('stringer')

    return runAction(async () => {
        const reference = parseUserReference(formData.get('reference'))
        if (!reference) throw new ActionError('Référence invalide : elle ressemble à lea#1234')

        const customer = await db.customer.findFirst({ where: { id: parseId(customerId, 'Client invalide'), userId: stringer.id } })
        if (!customer) throw new ActionError('Client introuvable')
        if (customer.playerId !== null) throw new ActionError('Cette fiche est déjà liée à un compte')

        const player = await db.user.findFirst({
            where: { username: reference.username, referenceCode: reference.referenceCode, role: 'player' },
            select: { id: true, email: true },
        })
        if (!player) throw new ActionError('Aucun compte client ne correspond à cette référence')

        const other = await db.customer.findFirst({ where: { userId: stringer.id, playerId: player.id }, select: { firstName: true } })
        if (other) throw new ActionError(`Ce compte est déjà lié à votre fiche « ${other.firstName} »`)

        const pending = await db.linkRequest.findUnique({ where: { stringerId_playerId: { stringerId: stringer.id, playerId: player.id } } })
        if (pending?.initiatedBy === 'player') throw new ActionError('Ce client vous a déjà envoyé une demande : validez-la dans Demandes')
        if (pending) throw new ActionError('Invitation déjà envoyée à ce compte')

        await db.linkRequest.create({ data: { stringerId: stringer.id, playerId: player.id, customerId: customer.id, initiatedBy: 'stringer' } })
        await notify(player.email, linkRequestEmail({ fromName: stringer.username, toStringer: false, appUrl: appUrl() }), stringer.username, stringer.email)
        revalidateRequests()
    })
}

export async function cancelInvite(requestId: number) {
    const { id: stringerId } = await requireRole('stringer')

    return runAction(async () => {
        await db.linkRequest.deleteMany({ where: { id: parseId(requestId, 'Invitation invalide'), stringerId, initiatedBy: 'stringer' } })
        revalidateRequests()
    })
}

export async function unlinkClient(customerId: number) {
    const { id: stringerId } = await requireRole('stringer')

    return runAction(async () => {
        const { count } = await db.customer.updateMany({
            where: { id: parseId(customerId, 'Client invalide'), userId: stringerId, playerId: { not: null } },
            data: { playerId: null },
        })
        if (count === 0) throw new ActionError('Cette fiche n’est liée à aucun compte')
        revalidateRequests()
    })
}

export async function acceptStringingRequest(requestId: number) {
    const stringer = await requireRole('stringer')

    return runAction(async () => {
        const id = parseId(requestId, 'Demande invalide')
        const request = await db.$transaction(async (transaction) => {
            const pending = await transaction.stringingRequest.findFirst({
                where: { id, stringerId: stringer.id, status: 'pending' },
                include: { customer: { select: { firstName: true, email: true, player: { select: { email: true } } } } },
            })
            if (!pending) throw new ActionError('Demande introuvable ou déjà traitée')

            const { standardPrice, ...priced } = await pricedJob(transaction, stringer.id, stringer.laborPrice, {
                sport: SPORTS.find((sport) => sport === pending.sport) ?? 'Tennis',
                stringSource: pending.stringSource === 'player' ? 'player' : 'shop',
                stringId: pending.stringReferenceId,
                playerStringName: pending.playerStringName,
                cross: pending.crossStringSource === null ? null : {
                    stringSource: pending.crossStringSource === 'player' ? 'player' : 'shop',
                    stringId: pending.crossStringReferenceId,
                    playerStringName: pending.crossPlayerStringName,
                },
                discount: 0,
            })
            const job = await transaction.racketJob.create({
                data: {
                    userId: stringer.id,
                    customerId: pending.customerId,
                    sport: pending.sport,
                    tension: pending.tension,
                    racketBrand: pending.racketBrand,
                    racketModel: pending.racketModel,
                    ...priced,
                    stringSource: pending.stringSource,
                },
            })
            await transaction.customer.update({
                where: { id: pending.customerId },
                data: { sport: pending.sport, defaultTension: pending.tension, defaultPrice: standardPrice },
            })
            // Garde contre un double traitement : l'annulation du client ou un second clic.
            const { count } = await transaction.stringingRequest.updateMany({ where: { id: pending.id, status: 'pending' }, data: { status: 'accepted', jobId: job.id } })
            if (count === 0) throw new ActionError('Demande déjà traitée')
            return pending
        })

        await notify(
            request.customer.player?.email ?? request.customer.email,
            stringingDecisionEmail({
                firstName: request.customer.firstName,
                racket: [request.racketBrand, request.racketModel].filter(Boolean).join(' '),
                accepted: true,
                stringerName: stringer.username,
            }),
            stringer.username,
            stringer.email,
        )
        revalidateRequests()
        revalidatePath('/stats')
    })
}

export async function declineStringingRequest(requestId: number) {
    const stringer = await requireRole('stringer')

    return runAction(async () => {
        const id = parseId(requestId, 'Demande invalide')
        const request = await db.stringingRequest.findFirst({
            where: { id, stringerId: stringer.id, status: 'pending' },
            include: { customer: { select: { firstName: true, email: true, player: { select: { email: true } } } } },
        })
        if (!request) throw new ActionError('Demande introuvable ou déjà traitée')

        const { count } = await db.stringingRequest.updateMany({ where: { id: request.id, status: 'pending' }, data: { status: 'declined' } })
        if (count === 0) throw new ActionError('Demande déjà traitée')
        await notify(
            request.customer.player?.email ?? request.customer.email,
            stringingDecisionEmail({
                firstName: request.customer.firstName,
                racket: [request.racketBrand, request.racketModel].filter(Boolean).join(' '),
                accepted: false,
                stringerName: stringer.username,
            }),
            stringer.username,
            stringer.email,
        )
        revalidateRequests()
    })
}
