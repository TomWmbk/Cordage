import { getReportJobs, getShopStrings } from '@/lib/report-jobs'
import { pageStyles } from '@/lib/styles'
import { ExportButton } from '@/components/export-button'
import { requireRole } from '@/lib/auth'
import { PageIntro } from '@/components/page-intro'
import { ActivityReport } from '@/components/activity-report'

export const dynamic = 'force-dynamic'

export default async function StatsPage() {
    const { id: userId } = await requireRole('stringer')

    const [jobs, strings] = await Promise.all([getReportJobs(userId), getShopStrings(userId)])

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow="Lecture atelier"
                title="Performance"
                description="Raquettes faites, bénéfice et cordages posés, par période, par sport et par état."
                action={<div className="w-full sm:w-auto [&>button]:w-full">
                    <ExportButton />
                </div>}
            />
            <ActivityReport jobs={jobs} strings={strings} />
        </main>
    )
}
