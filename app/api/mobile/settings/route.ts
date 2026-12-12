import { updatePricingSettings } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { laborPrice: number }
export async function PATCH(request: Request) {
    return actionResponse(await updatePricingSettings(toFormData(await readJson(request))))
}
