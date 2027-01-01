'use server'

import bcrypt from 'bcryptjs'
import { getCurrentUser, requireRole } from '@/lib/auth'
import { db } from '@/lib/db'
import { ActionError, runAction } from '@/lib/action-result'
import { renewSessionCookie } from '@/lib/session-token'
import { SPORTS, parsePasswordChangeInput, parsePricingSettingsInput, parseProfileSettingsInput } from '@/lib/domain'
import { parseReadyMessage } from '@/lib/ready-message'
import { resetStockAlert } from '@/lib/reel-inventory'
import { parseStockAlertsInput } from '@/lib/reel-stock'
import { parseLengthsInput } from '@/lib/string-lengths'
import { revalidatePath } from 'next/cache'

export async function addRacketBrand(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const value = formData.get('name')
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 80) throw new ActionError('Marque invalide')
        const name = value.trim()
        const key = name.toLocaleLowerCase('fr')
        await db.racketBrand.upsert({ where: { userId_key: { userId, key } }, create: { userId, key, name }, update: {} })
        revalidatePath('/settings')
        revalidatePath('/dashboard')
    })
}

export async function updatePricingSettings(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parsePricingSettingsInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        await db.user.update({
            where: { id: userId },
            data: parsed.data,
        })

        revalidatePath('/settings')
        revalidatePath('/dashboard')
    })
}

export async function updateStringingLengths(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseLengthsInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        await db.$transaction(SPORTS.map((sport) => db.stringingLength.upsert({
            where: { userId_sport: { userId, sport } },
            create: { userId, sport, ...parsed.data[sport] },
            update: parsed.data[sport],
        })))

        revalidatePath('/settings')
        revalidatePath('/dashboard')
        revalidatePath('/stock')
    })
}

export async function updateStockAlerts(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const owned = await db.stringReference.findMany({ where: { userId }, select: { id: true } })
        const parsed = parseStockAlertsInput(formData, owned.map(({ id }) => id))
        if (!parsed.ok) throw new ActionError(parsed.error)
        const { lowStockPoses, references } = parsed.data

        await db.$transaction(async (transaction) => {
            await transaction.user.update({ where: { id: userId }, data: { lowStockPoses } })
            for (const { id, ...data } of references) await transaction.stringReference.updateMany({ where: { id, userId }, data })
            // Un stock repassé au-dessus du nouveau seuil pourra prévenir de nouveau.
            for (const { id } of owned) await resetStockAlert(transaction, id)
        })

        revalidatePath('/settings')
        revalidatePath('/dashboard')
        revalidatePath('/stock')
    })
}

export async function updateReadyMessage(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseReadyMessage(formData.get('readyMessage'))
        if (!parsed.ok) throw new ActionError(parsed.error)

        await db.user.update({ where: { id: userId }, data: { readyMessage: parsed.data } })

        revalidatePath('/settings')
        revalidatePath('/dashboard')
        revalidatePath('/clients', 'layout')
    })
}

export async function updateProfileSettings(formData: FormData) {
    const { id: userId } = await requireRole('stringer')

    return runAction(async () => {
        const parsed = parseProfileSettingsInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        const conflict = await db.user.findFirst({
            where: {
                id: { not: userId },
                role: 'stringer',
                OR: [{ username: parsed.data.username }, { email: parsed.data.email }],
            },
            select: { username: true, email: true },
        })
        if (conflict?.username === parsed.data.username) {
            throw new ActionError('Ce nom d’utilisateur est déjà utilisé')
        }
        if (conflict?.email === parsed.data.email) {
            throw new ActionError('Cette adresse e-mail est déjà utilisée')
        }

        await db.user.update({
            where: { id: userId },
            data: parsed.data,
        })

        revalidatePath('/settings')
        return parsed.data
    })
}

async function verifyPassword(userId: number, password: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { password: true } })
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new ActionError('Mot de passe actuel incorrect')
    }
}

export async function changePassword(formData: FormData) {
    const { id: userId } = await getCurrentUser()

    return runAction(async () => {
        const parsed = parsePasswordChangeInput(formData)
        if (!parsed.ok) throw new ActionError(parsed.error)

        await verifyPassword(userId, parsed.data.currentPassword)
        const user = await db.user.update({
            where: { id: userId },
            data: { password: await bcrypt.hash(parsed.data.newPassword, 12), sessionVersion: { increment: 1 } },
        })
        await renewSessionCookie(user)
    })
}

export async function deleteAccount(formData: FormData) {
    const { id: userId, role } = await getCurrentUser()

    return runAction(async () => {
        const password = formData.get('password')
        if (typeof password !== 'string' || !password) throw new ActionError('Saisissez votre mot de passe pour confirmer')
        await verifyPassword(userId, password)

        // Un compte client supprimé délie ses fiches (SET NULL) et efface ses demandes de liaison.
        if (role !== 'stringer') {
            await db.user.delete({ where: { id: userId } })
            return
        }
        await db.$transaction([
            db.stringingRequest.deleteMany({ where: { stringerId: userId } }),
            db.linkRequest.deleteMany({ where: { stringerId: userId } }),
            db.racketJob.deleteMany({ where: { userId } }),
            db.customer.deleteMany({ where: { userId } }),
            // Les bobines bloquent la suppression de leur référence.
            db.reelPurchase.deleteMany({ where: { stringReference: { userId } } }),
            db.stringReference.deleteMany({ where: { userId } }),
            db.racketBrand.deleteMany({ where: { userId } }),
            db.user.delete({ where: { id: userId } }),
        ])
    })
}
