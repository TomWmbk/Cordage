import { getReportJobs, getStockReferences } from '@/lib/report-jobs'
import { loadLengths } from '@/lib/reel-inventory'
import { db } from '@/lib/db'
import { pageStyles } from '@/lib/styles'
import { ExportButton } from '@/components/export-button'
import { requireRole } from '@/lib/auth'
import { PageIntro } from '@/components/page-intro'
import { ActivityReport } from '@/components/activity-report'

export const dynamic = 'force-dynamic'

export default async function StatsPage() {
    const { id: userId } = await requireRole('stringer')

    const [jobs, references, lengths] = await Promise.all([getReportJobs(userId), getStockReferences(userId), loadLengths(db, userId)])

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow="Lecture atelier"
                title="Performance"
                description="Raquettes faites, bénéfice et bobines consommées, par période, par sport et par état."
                action={<div className="w-full sm:w-auto [&>button]:w-full">
                    <ExportButton />
                </div>}
            />
            <ActivityReport jobs={jobs} references={references} lengths={lengths} />
        </main>
    )
}
