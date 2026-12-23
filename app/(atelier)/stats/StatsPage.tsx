import { db as prisma } from '@/lib/db'
import { pageStyles } from '@/lib/styles'
import { ExportButton } from '@/components/export-button'
import { requireRole } from '@/lib/auth'
import { PageIntro } from '@/components/page-intro'
import { ActivityReport } from '@/components/activity-report'

export const dynamic = 'force-dynamic'

export default async function StatsPage() {
    const { id: userId } = await requireRole('stringer')

    const jobs = await prisma.racketJob.findMany({
        where: { userId },
        include: { customer: { select: { sport: true } } },
        orderBy: { createdAt: 'desc' },
    })

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow="Lecture atelier"
                title="Performance"
                description="Volume, encaissements et statuts par sport, filtrés selon ce que vous voulez voir."
                action={<div className="w-full sm:w-auto [&>button]:w-full">
                    <ExportButton />
                </div>}
            />
            <ActivityReport jobs={jobs.map(({ customer, ...job }) => ({ ...job, sport: customer.sport, createdAt: job.createdAt.toISOString() }))} />
        </main>
    )
}
