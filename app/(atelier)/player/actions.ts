'use server'

import { availableStringReference } from '@/lib/reel-stock'
import { loadLengths } from '@/lib/reel-inventory'
import { cutsFor } from '@/lib/string-lengths'
import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { db } from '@/lib/db'
import { ActionError, runAction } from '@/lib/action-result'
import { customerDisplayName, parsePlayerProfileInput, parseStringingRequestInput, parseUserReference, type CrossString } from '@/lib/domain'
import { appUrl, notify } from '@/lib/mailer'
import { linkRequestEmail, stringingRequestEmail } from '@/lib/notifications'

function parseId(value: number, error: string) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new ActionError(error)
    return value
}

function revalidatePlayer() {
    revalidatePath('/player', 'layout')
    revalidatePath('/demandes')
}

export async function updatePlayerProfile(formData: FormData) {
    const { id: playerId } = await requireRole('player')

    return runAction(async () => {
        const parsed = parsePlayerProfileInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const conflict = await db.user.findFirst({ where: { id: { not: playerId }, role: 'player', email: parsed.data.email }, select: { id: true } })
        if (conflict) throw new ActionError('Cette adresse e-mail est déjà utilisée')

        await db.user.update({ where: { id: playerId }, data: parsed.data })
        revalidatePlayer()
    })
}

export async function requestLink(formData: FormData) {
    const player = await requireRole('player')

    return runAction(async () => {
        const reference = parseUserReference(formData.get('reference'))
        if (!reference) throw new ActionError('Référence invalide : elle ressemble à atelier#1234')

        const stringer = await db.user.findFirst({
            where: { username: reference.username, referenceCode: reference.referenceCode, role: 'stringer' },
            select: { id: true, email: true },
        })
        if (!stringer) throw new ActionError('Aucun cordeur ne correspond à cette référence')

        const linked = await db.customer.findFirst({ where: { userId: stringer.id, playerId: player.id }, select: { id: true } })
        if (linked) throw new ActionError('Vous êtes déjà lié à ce cordeur')

        const pending = await db.linkRequest.findUnique({ where: { stringerId_playerId: { stringerId: stringer.id, playerId: player.id } } })
        if (pending?.initiatedBy === 'stringer') throw new ActionError('Ce cordeur vous a déjà invité : acceptez son invitation ci-dessous')
        if (pending) throw new ActionError('Demande déjà envoyée à ce cordeur')

        await db.linkRequest.create({ data: { stringerId: stringer.id, playerId: player.id, initiatedBy: 'player' } })
        const playerName = customerDisplayName({ firstName: player.firstName ?? player.username, lastName: player.lastName })
        await notify(stringer.email, linkRequestEmail({ fromName: playerName, toStringer: true, appUrl: appUrl() }))
        revalidatePlayer()
    })
}

export async function cancelLinkRequest(requestId: number) {
    const { id: playerId } = await requireRole('player')

    return runAction(async () => {
        await db.linkRequest.deleteMany({ where: { id: parseId(requestId, 'Demande invalide'), playerId, initiatedBy: 'player' } })
        revalidatePlayer()
    })
}

export async function acceptLinkInvite(requestId: number) {
    const player = await requireRole('player')

    return runAction(async () => {
        const id = parseId(requestId, 'Invitation invalide')
        await db.$transaction(async (transaction) => {
            const invite = await transaction.linkRequest.findFirst({
                where: { id, playerId: player.id, initiatedBy: 'stringer' },
                include: { customer: true },
            })
            if (!invite?.customer || invite.customer.userId !== invite.stringerId) throw new ActionError('Invitation introuvable')
            if (invite.customer.playerId !== null) throw new ActionError('Cette fiche est déjà liée à un autre compte')

            await transaction.customer.update({
                where: { id: invite.customer.id },
                data: {
                    playerId: player.id,
                    email: invite.customer.email ?? player.email,
                    phone: invite.customer.phone ?? player.phone,
                    lastName: invite.customer.lastName ?? player.lastName,
                },
            })
            await transaction.linkRequest.delete({ where: { id: invite.id } })
        })
        revalidatePlayer()
        revalidatePath('/clients', 'layout')
    })
}

export async function declineLinkInvite(requestId: number) {
    const { id: playerId } = await requireRole('player')

    return runAction(async () => {
        await db.linkRequest.deleteMany({ where: { id: parseId(requestId, 'Invitation invalide'), playerId, initiatedBy: 'stringer' } })
        revalidatePlayer()
    })
}

export async function unlinkStringer(customerId: number) {
    const { id: playerId } = await requireRole('player')

    return runAction(async () => {
        const { count } = await db.customer.updateMany({ where: { id: parseId(customerId, 'Cordeur invalide'), playerId }, data: { playerId: null } })
        if (count === 0) throw new ActionError('Cordeur introuvable')
        revalidatePlayer()
        revalidatePath('/clients', 'layout')
    })
}

export async function createStringingRequest(formData: FormData) {
    const player = await requireRole('player')

    return runAction(async () => {
        const parsed = parseStringingRequestInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)
        const { stringerId, stringId, cross, ...request } = parsed.data

        const customer = await db.customer.findFirst({
            where: { userId: stringerId, playerId: player.id },
            select: { id: true, firstName: true, lastName: true, user: { select: { email: true } } },
        })
        if (!customer) throw new ActionError('Liez-vous d’abord à ce cordeur')

        const cuts = cutsFor(await loadLengths(db, stringerId), request.sport, cross !== null)
        const nameOf = async (choice: CrossString, cutCm: number) => {
            if (choice.stringSource === 'player') return choice.playerStringName ?? 'son propre cordage'
            const reference = await db.stringReference.findFirst({
                where: { id: choice.stringId ?? -1, userId: stringerId, ...availableStringReference(cutCm) },
                select: { brand: true, model: true, gauge: true },
            })
            if (!reference) throw new ActionError('Ce cordage n’est plus disponible : choisissez-en un autre')
            return [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ')
        }
        const mainsName = await nameOf({ ...request, stringId }, cuts.mainsCm)
        const stringLabel = cross ? `hybride ${mainsName} / ${await nameOf(cross, cuts.crossesCm)}` : mainsName

        await db.stringingRequest.create({
            data: {
                ...request, stringerId, customerId: customer.id, stringReferenceId: stringId,
                crossStringSource: cross?.stringSource, crossStringReferenceId: cross?.stringId, crossPlayerStringName: cross?.playerStringName,
            },
        })

        await notify(customer.user.email, stringingRequestEmail({
            playerName: customerDisplayName(customer),
            racket: [request.racketBrand, request.racketModel].filter(Boolean).join(' '),
            stringLabel,
            tension: request.tension,
            message: request.message,
            appUrl: appUrl(),
        }))
        revalidatePlayer()
        revalidatePath('/dashboard')
    })
}

export async function cancelStringingRequest(requestId: number) {
    const { id: playerId } = await requireRole('player')

    return runAction(async () => {
        const { count } = await db.stringingRequest.updateMany({
            where: { id: parseId(requestId, 'Demande invalide'), status: 'pending', customer: { playerId } },
            data: { status: 'cancelled' },
        })
        if (count === 0) throw new ActionError('Cette demande a déjà été traitée')
        revalidatePlayer()
        revalidatePath('/dashboard')
    })
}
