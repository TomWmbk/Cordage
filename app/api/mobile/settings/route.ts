import { updatePricingSettings, updateStringingLengths } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { laborPrice: number }
export async function PATCH(request: Request) {
    return actionResponse(await updatePricingSettings(toFormData(await readJson(request))))
}

// Longueurs par sport, en mètres. Corps : { Tennis_full, Tennis_mains, Tennis_crosses, Badminton_full… }
export async function PUT(request: Request) {
    return actionResponse(await updateStringingLengths(toFormData(await readJson(request))))
}
