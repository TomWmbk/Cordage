import { addReelPurchase, deleteStringReference, updateStringReference } from '@/app/(atelier)/stock/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'

type Context = { params: Promise<{ id: string }> }

// Même corps que la création. L'app n'envoie pas isInStock quand il est coché, jusqu'à la 0.5.4.
export async function PUT(request: Request, { params }: Context) {
    return actionResponse(await updateStringReference(routeId((await params).id), toFormData({ isInStock: true, ...await readJson(request) })))
}

export async function DELETE(_request: Request, { params }: Context) {
    return actionResponse(await deleteStringReference(routeId((await params).id)))
}

// Nouvelle bobine. Corps : { purchasePrice, length, remainingLength? } en mètres
export async function POST(request: Request, { params }: Context) {
    return actionResponse(await addReelPurchase(routeId((await params).id), toFormData(await readJson(request))))
}
