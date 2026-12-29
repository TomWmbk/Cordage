import { cookies } from 'next/headers'
import { changePassword } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'
import { sessionCookieName } from '@/lib/session-token'

// Corps : { currentPassword, newPassword, confirmPassword }. Renvoie le nouveau jeton : l'ancien ne marche plus.
export async function POST(request: Request) {
    const result = await changePassword(toFormData(await readJson(request)))
    if (!result.ok) return actionResponse(result)
    const cookieName = sessionCookieName()
    return actionResponse({ ok: true, data: { cookieName, token: (await cookies()).get(cookieName)?.value } })
}
