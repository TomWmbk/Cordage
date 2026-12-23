import { createJob } from '@/app/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

// Corps : customerId?, firstName, lastName?, sport, racketBrand, racketModel?, tension,
// stringSource ("shop" | "player"), stringId?, playerStringName?, discount?, received?, applyCredit?,
// hybrid?, crossStringSource?, crossStringId?, crossPlayerStringName?
export async function POST(request: Request) {
    return actionResponse(await createJob(toFormData(await readJson(request))))
}
