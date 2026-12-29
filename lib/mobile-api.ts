import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { loginLookups } from '@/lib/domain'
import { sessionToken } from '@/lib/session-token'

export async function mobileLogin(identifier: unknown, password: unknown) {
    if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier.trim() || !password) return null

    for (const where of loginLookups(identifier, 'stringer')) {
        const user = await db.user.findFirst({ where })
        if (!user) continue
        if (!(await bcrypt.compare(password, user.password))) return null
        const token = await sessionToken(user)
        return { token, user }
    }
    return null
}

// Comme sur le site : signalé seulement après un mot de passe correct.
export async function isPlayerLogin(identifier: unknown, password: unknown) {
    if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier.trim() || !password) return false

    for (const where of loginLookups(identifier, 'player')) {
        const user = await db.user.findFirst({ where })
        if (user) return bcrypt.compare(password, user.password)
    }
    return false
}

// Les cases cochées du site valent "on" : true devient "on", false est omis.
export function toFormData(body: Record<string, unknown>) {
    const form = new FormData()
    for (const [key, value] of Object.entries(body)) {
        if (value === true) form.set(key, 'on')
        else if (value !== null && value !== undefined && value !== false) form.set(key, String(value))
    }
    return form
}

export function routeId(value: string) {
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 ? id : -1
}

export function actionResponse<T>(result: { ok: true; data: T } | { ok: false; error: string }) {
    return result.ok
        ? NextResponse.json({ ok: true, data: result.data ?? null })
        : NextResponse.json({ ok: false, error: result.error }, { status: 400 })
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
    const body = await request.json().catch(() => null)
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {}
}
