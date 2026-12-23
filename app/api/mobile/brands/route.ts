import { addRacketBrand } from '@/app/(atelier)/settings/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : { name }
export async function POST(request: Request) {
    return actionResponse(await addRacketBrand(toFormData(await readJson(request))))
}
