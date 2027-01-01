import { updatePricingSettings, updateReadyMessage, updateStockAlerts, updateStringingLengths } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { laborPrice: number }, { readyMessage: string } (vide : texte par défaut)
// ou { lowStockPoses, threshold_<id> (vide : seuil général), email_<id> } pour les alertes de stock
export async function PATCH(request: Request) {
    const body = await readJson(request)
    if ('readyMessage' in body) return actionResponse(await updateReadyMessage(toFormData(body)))
    if ('lowStockPoses' in body) return actionResponse(await updateStockAlerts(toFormData(body)))
    return actionResponse(await updatePricingSettings(toFormData(body)))
}

// Longueurs par sport, en mètres. Corps : { Tennis_full, Tennis_mains, Tennis_crosses, Badminton_full… }
export async function PUT(request: Request) {
    return actionResponse(await updateStringingLengths(toFormData(await readJson(request))))
}
