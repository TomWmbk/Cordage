import { cancelReelPurchase, updateReelPurchase } from '@/app/(atelier)/stock/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'

type Context = { params: Promise<{ id: string; reelId: string }> }

// Même corps que l'ajout d'une bobine.
export async function PUT(request: Request, { params }: Context) {
    const { id, reelId } = await params
    return actionResponse(await updateReelPurchase(routeId(id), routeId(reelId), toFormData(await readJson(request))))
}

export async function DELETE(_request: Request, { params }: Context) {
    const { id, reelId } = await params
    return actionResponse(await cancelReelPurchase(routeId(id), routeId(reelId)))
}
