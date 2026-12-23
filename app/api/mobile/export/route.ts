import { exportData } from '@/app/actions'
import { jobsCsv } from '@/lib/csv'

export const dynamic = 'force-dynamic'

export async function GET() {
    return new Response(jobsCsv(await exportData()), {
        headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="cordage.csv"' },
    })
}
