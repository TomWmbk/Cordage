import { deleteJob, toggleJobStatus } from '@/app/actions'
import { actionResponse, readJson } from '@/lib/mobile-api'

type Context = { params: Promise<{ id: string }> }

// Corps : { field: "isDone" | "isPaid" | "isReturned", enabled: boolean }
export async function PATCH(request: Request, { params }: Context) {
    const { field, enabled } = await readJson(request)
    return actionResponse(await toggleJobStatus(Number((await params).id), field, enabled as boolean))
}

export async function DELETE(_request: Request, { params }: Context) {
    return actionResponse(await deleteJob(Number((await params).id)))
}
