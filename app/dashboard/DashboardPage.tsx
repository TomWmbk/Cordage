import { availableStringReference } from '@/lib/reel-stock'
import { db as prisma } from '@/lib/db'
import { Header } from '@/components/header'
import { NewJobForm, type EditableJob } from '@/components/new-job-form'
import { JobRow } from '@/components/job-row'
import { pageStyles } from '@/lib/styles'
import { requireRole } from '@/lib/auth'
import { getRacketBrands } from '@/lib/racket-brands'
import { PageIntro } from '@/components/page-intro'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function DashboardPage({
    searchParams,
}: {
    searchParams: Promise<{ edit?: string | string[] }>
}) {
    const { id: userId, laborPrice } = await requireRole('stringer')
    const brands = await getRacketBrands(userId)
    const editId = Number((await searchParams).edit)

    // Fetch active jobs (not fully complete) - only for current user
    const activeJobs = await prisma.racketJob.findMany({
        where: {
            userId,
            OR: [
                { isDone: false },
                { isPaid: false },
                { isReturned: false }
            ]
        },
        include: { customer: { select: { id: true, firstName: true, lastName: true, phone: true, sport: true } } },
        orderBy: {
            createdAt: 'desc'
        }
    })

    const [pendingStringing, pendingLinks] = await Promise.all([
        prisma.stringingRequest.count({ where: { stringerId: userId, status: 'pending' } }),
        prisma.linkRequest.count({ where: { stringerId: userId, initiatedBy: 'player' } }),
    ])
    const pendingRequests = pendingStringing + pendingLinks

    const jobToEdit = Number.isSafeInteger(editId) && editId > 0
        ? await prisma.racketJob.findFirst({ where: { id: editId, userId }, include: { customer: { select: { id: true, firstName: true, lastName: true, phone: true, sport: true } } } })
        : null

    // Une pose modifiée garde son cordage dans la liste, même s'il n'est plus en stock.
    const stringReferences = await prisma.stringReference.findMany({
        where: { userId, OR: [availableStringReference, { id: jobToEdit?.stringReferenceId ?? -1 }] },
        orderBy: { brand: 'asc' },
        select: {
            id: true,
            brand: true,
            model: true,
            gauge: true,
            price: true,
        },
    })

    const editingJob = jobToEdit ? toEditableJob(jobToEdit, stringReferences, laborPrice) : undefined

    return (
        <div className={pageStyles.wrapper}>
            <Header />

            <main className={pageStyles.container}>
                {pendingRequests > 0 && (
                    <Link href="/demandes" className="mb-6 flex items-center justify-between gap-3 border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm font-semibold text-ink hover:bg-acid/20 dark:text-white">
                        <span>{pendingRequests === 1 ? '1 demande client en attente' : `${pendingRequests} demandes clients en attente`}</span>
                        <span aria-hidden="true">Voir →</span>
                    </Link>
                )}
                <PageIntro
                    eyebrow="File active"
                    title="Plan de travail"
                    description="Ajoutez une raquette, puis faites-la avancer jusqu’au retour client."
                />

                {/* New Job Section */}
                <section className="motion-enter-delayed mb-14">
                    <NewJobForm brands={brands} key={editingJob?.id ?? 'new'} stringReferences={stringReferences} laborPrice={laborPrice} editingJob={editingJob} />
                </section>

                {/* Active Jobs Section */}
                <section>
                    <div className={pageStyles.sectionHeader}>
                        <h2 className={pageStyles.sectionTitle}>Raquettes en cours</h2>
                        <span className={pageStyles.countBadge}>
                            {activeJobs.length}
                        </span>
                    </div>

                    <div className="space-y-4">
                        {activeJobs.length === 0 ? (
                            <div className={pageStyles.emptyState}>
                                <p className="font-display text-2xl font-bold uppercase text-ink dark:text-white">Plan de travail dégagé</p>
                                <p className="mt-2">La prochaine raquette apparaîtra ici.</p>
                            </div>
                        ) : (
                            activeJobs.map((job) => (
                                <JobRow key={job.id} job={{
                                    ...job,
                                    createdAt: job.createdAt.toISOString()
                                }} />
                            ))
                        )}
                    </div>
                </section>

            </main>
        </div>
    )
}

function toEditableJob(
    job: { id: number; tension: string; racketBrand: string; racketModel: string | null; price: number; isPaid: boolean; isReturned: boolean; receivedCents: number | null; creditAppliedCents: number; stringName: string | null; stringSource: string; stringReferenceId: number | null; customer: { id: number; firstName: string; lastName: string | null; phone: string | null; sport: string } },
    stringReferences: { id: number; brand: string; model: string; gauge: string | null; price: number }[],
    laborPrice: number,
): EditableJob {
    const stringSource = job.stringSource === 'player' ? 'player' : 'shop'
    // Les poses antérieures à stringReferenceId ne gardent que le nom du cordage.
    const reference = stringSource !== 'shop'
        ? undefined
        : job.stringReferenceId !== null
            ? stringReferences.find((r) => r.id === job.stringReferenceId)
            : stringReferences.find((r) => [r.brand, r.model, r.gauge].filter(Boolean).join(' ') === job.stringName)
    const canDeriveDiscount = stringSource === 'player' || reference !== undefined
    const standardPrice = laborPrice + (reference?.price ?? 0)

    return {
        id: job.id,
        customerId: job.customer.id,
        firstName: job.customer.firstName,
        lastName: job.customer.lastName,
        sport: job.customer.sport,
        racketBrand: job.racketBrand,
        racketModel: job.racketModel,
        tension: job.tension,
        stringSource,
        stringId: reference?.id ?? null,
        playerStringName: stringSource === 'player' && job.stringName !== 'Bobine du joueur' ? job.stringName : null,
        price: job.price,
        priceLocked: job.isPaid || job.isReturned || (job.receivedCents ?? 0) > 0 || job.creditAppliedCents > 0,
        discount: canDeriveDiscount ? Math.max(0, Math.round((standardPrice - job.price) * 100) / 100) : 0,
    }
}
