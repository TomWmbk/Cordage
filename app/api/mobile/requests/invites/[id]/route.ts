import { cancelInvite } from '@/app/(atelier)/demandes/actions'
import { actionResponse, routeId } from '@/lib/mobile-api'

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    return actionResponse(await cancelInvite(routeId((await params).id)))
}
