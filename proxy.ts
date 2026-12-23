import { getToken } from 'next-auth/jwt'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { destinationForRole } from '@/lib/domain'
import { FixedWindowRateLimiter, clientIdentifier } from '@/lib/rate-limit'

const stringerPaths = ['/dashboard', '/clients', '/demandes', '/stock', '/stats', '/settings']
const WINDOW_MS = 15 * 60 * 1_000
const globalForRateLimit = globalThis as unknown as {
    cordageRateLimiters?: { perAccount: FixedWindowRateLimiter; perAddress: FixedWindowRateLimiter }
}
// Par compte : bloque l'essai de mots de passe sur un compte. Par adresse, plus large :
// un club ou un réseau mobile partage souvent la même adresse entre de nombreux clients.
const rateLimiters = globalForRateLimit.cordageRateLimiters ?? {
    perAccount: new FixedWindowRateLimiter(10, WINDOW_MS),
    perAddress: new FixedWindowRateLimiter(50, WINDOW_MS),
}
globalForRateLimit.cordageRateLimiters = rateLimiters

async function loginIdentifier(request: NextRequest): Promise<string> {
    const isJson = request.headers.get('content-type')?.includes('application/json')
    const value = isJson
        ? (await request.clone().json().catch(() => null))?.username
        : (await request.clone().formData().catch(() => null))?.get('username')
    return typeof value === 'string' ? value.trim().toLowerCase().slice(0, 254) : ''
}

export async function proxy(request: NextRequest) {
    const pathname = request.nextUrl.pathname
    const isRegistration = request.method === 'POST' && pathname === '/api/auth/register'
    const isLogin = request.method === 'POST' && (pathname === '/api/auth/callback/credentials' || pathname === '/api/mobile/login')

    if (isRegistration || isLogin) {
        const address = clientIdentifier(request.headers)
        const accountKey = isLogin ? `login:${address}:${await loginIdentifier(request)}` : `register:${address}`
        const results = [rateLimiters.perAccount.check(accountKey), rateLimiters.perAddress.check(address)]
        const blocked = results.find((result) => !result.allowed)
        if (blocked) {
            // `url` porte l'erreur sous la forme que signIn() de NextAuth sait lire.
            return NextResponse.json(
                { error: 'Trop de tentatives. Réessayez dans quelques minutes.', url: new URL('/login?error=RATE_LIMITED', request.url).toString() },
                {
                    status: 429,
                    headers: {
                        'Cache-Control': 'no-store',
                        'Retry-After': String(blocked.retryAfterSeconds),
                    },
                },
            )
        }
    }

    const token = await getToken({
        req: request,
        secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
    })

    const isStringerPath = stringerPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))
    const isPlayerPath = pathname === '/player' || pathname.startsWith('/player/')
    const isAuthPage = pathname === '/login' || pathname === '/register'
    const role = token?.role
    const hasKnownRole = role === 'stringer' || role === 'player'

    if (!token && (isStringerPath || isPlayerPath)) {
        return NextResponse.redirect(new URL(`/login?role=${isPlayerPath ? 'player' : 'stringer'}`, request.url))
    }

    // Compte supprimé depuis un autre appareil ou rôle inconnu : on efface ce jeton.
    const isOrphanedSession = pathname === '/login' && request.nextUrl.searchParams.has('expired')
    if (token && isAuthPage && (isOrphanedSession || !hasKnownRole)) {
        const response = NextResponse.next()
        response.cookies.delete('next-auth.session-token')
        response.cookies.delete('__Secure-next-auth.session-token')
        return response
    }

    if (token && (isAuthPage || (isStringerPath && role !== 'stringer') || (isPlayerPath && role !== 'player'))) {
        return NextResponse.redirect(new URL(destinationForRole(role), request.url))
    }

    return NextResponse.next()
}

export const config = {
    matcher: [
        '/dashboard/:path*',
        '/clients/:path*',
        '/demandes/:path*',
        '/stock/:path*',
        '/stats/:path*',
        '/settings/:path*',
        '/player/:path*',
        '/login',
        '/register',
        '/api/auth/register',
        '/api/auth/callback/credentials',
        '/api/mobile/login',
    ],
}
