import { inviteClient, unlinkClient } from '@/app/(atelier)/demandes/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'

type Context = { params: Promise<{ id: string }> }

// Corps : { reference: "lea#1234" }
export async function POST(request: Request, { params }: Context) {
    return actionResponse(await inviteClient(routeId((await params).id), toFormData(await readJson(request))))
}

export async function DELETE(_request: Request, { params }: Context) {
    return actionResponse(await unlinkClient(routeId((await params).id)))
}
