import { cookies } from 'next/headers'
import { encode } from 'next-auth/jwt'

export const SESSION_MAX_AGE = 30 * 24 * 60 * 60

function isSecure() {
    return process.env.NEXTAUTH_URL?.startsWith('https://') ?? false
}

export function sessionCookieName() {
    return `${isSecure() ? '__Secure-' : ''}next-auth.session-token`
}

// L'app Android renvoie ce jeton dans le cookie de session NextAuth :
// les server actions du site s'appliquent alors telles quelles.
export function sessionToken(user: { id: number; username: string; email: string | null; role: string; sessionVersion: number }) {
    return encode({
        token: { id: String(user.id), name: user.username, email: user.email, role: user.role, sessionVersion: user.sessionVersion },
        secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '',
        maxAge: SESSION_MAX_AGE,
    })
}

// Garde l'appareil courant connecté quand les autres jetons viennent d'être refusés.
export async function renewSessionCookie(user: Parameters<typeof sessionToken>[0]) {
    (await cookies()).set(sessionCookieName(), await sessionToken(user), {
        httpOnly: true, sameSite: 'lax', path: '/', secure: isSecure(), maxAge: SESSION_MAX_AGE,
    })
}
