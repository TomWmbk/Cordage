import { deleteJob, setJobPayment, toggleJobStatus, updateJob } from '@/app/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'

type Context = { params: Promise<{ id: string }> }

// Corps : { field: "isDone" | "isPaid" | "isReturned", enabled } ou { received } pour un paiement partiel.
export async function PATCH(request: Request, { params }: Context) {
    const id = routeId((await params).id)
    const body = await readJson(request)
    if ('received' in body) return actionResponse(await setJobPayment(id, toFormData({ received: body.received })))
    return actionResponse(await toggleJobStatus(id, body.field, body.enabled as boolean))
}

// Même corps que la création.
export async function PUT(request: Request, { params }: Context) {
    return actionResponse(await updateJob(routeId((await params).id), toFormData(await readJson(request))))
}

export async function DELETE(_request: Request, { params }: Context) {
    return actionResponse(await deleteJob(routeId((await params).id)))
}
