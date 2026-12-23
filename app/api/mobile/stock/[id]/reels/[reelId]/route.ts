import { cancelReelPurchase } from '@/app/(atelier)/stock/actions'
import { actionResponse, routeId } from '@/lib/mobile-api'

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; reelId: string }> }) {
    const { id, reelId } = await params
    return actionResponse(await cancelReelPurchase(routeId(id), routeId(reelId)))
}
