import { NextResponse } from 'next/server'
import { isPlayerLogin, mobileLogin, readJson } from '@/lib/mobile-api'
import { SESSION_MAX_AGE, sessionCookieName } from '@/lib/session-token'

export async function POST(request: Request) {
    const body = await readJson(request)
    const session = await mobileLogin(body.username, body.password)
    if (!session) {
        const error = await isPlayerLogin(body.username, body.password)
            ? "C'est un compte joueur : l'app est réservée aux comptes cordeur."
            : 'Identifiant ou mot de passe incorrect'
        return NextResponse.json({ ok: false, error }, { status: 401 })
    }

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
