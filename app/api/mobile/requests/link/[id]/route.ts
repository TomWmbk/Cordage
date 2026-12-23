import { acceptLinkRequest, declineLinkRequest } from '@/app/(atelier)/demandes/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'

// Corps : { accept: true, customerId: id | "new", sport } ou { accept: false }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    const id = routeId((await params).id)
    const { accept, ...body } = await readJson(request)
    return actionResponse(accept === true ? await acceptLinkRequest(id, toFormData(body)) : await declineLinkRequest(id))
}
