import { NextResponse } from 'next/server'
import { mobileLogin, readJson, sessionCookieName, SESSION_MAX_AGE } from '@/lib/mobile-api'

export async function POST(request: Request) {
    const body = await readJson(request)
    const session = await mobileLogin(body.username, body.password)
    if (!session) return NextResponse.json({ ok: false, error: 'Identifiant ou mot de passe incorrect' }, { status: 401 })

    return NextResponse.json({
        ok: true,
        data: {
            token: session.token,
            cookieName: sessionCookieName(),
            expiresIn: SESSION_MAX_AGE,
            username: session.user.username,
        },
    })
}
