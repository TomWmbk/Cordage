import { acceptStringingRequest, declineStringingRequest } from '@/app/(atelier)/demandes/actions'
import { actionResponse, readJson, routeId } from '@/lib/mobile-api'

// Corps : { accept: boolean }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    const id = routeId((await params).id)
    const { accept } = await readJson(request)
    return actionResponse(accept === true ? await acceptStringingRequest(id) : await declineStringingRequest(id))
}
