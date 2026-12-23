import { updateProfileSettings } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { username, email }
export async function PATCH(request: Request) {
    return actionResponse(await updateProfileSettings(toFormData(await readJson(request))))
}
