import { changePassword } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { currentPassword, newPassword, confirmPassword }
export async function POST(request: Request) {
    return actionResponse(await changePassword(toFormData(await readJson(request))))
}
