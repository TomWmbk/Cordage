import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { Header } from '@/components/header'
import { PageIntro } from '@/components/page-intro'
import { JobRow } from '@/components/job-row'
import { CustomerForm } from '@/components/customer-form'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { customerDisplayName, formatEuros } from '@/lib/domain'

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: userId } = await requireRole('stringer')
    const customerId = Number((await params).id)
    if (!Number.isSafeInteger(customerId) || customerId <= 0) notFound()

    const customer = await db.customer.findFirst({
        where: { id: customerId, userId },
        include: { jobs: { orderBy: { createdAt: 'desc' } } },
    })
    if (!customer) notFound()

    const due = customer.jobs.filter((job) => !job.isPaid).reduce((total, job) => total + job.price, 0)
    const name = customerDisplayName(customer)

    return (
        <div className={pageStyles.wrapper}>
            <Header />
            <main className={pageStyles.container}>
                <PageIntro
                    eyebrow={customer.sport}
                    title={name}
                    description={[
                        `${customer.jobs.length} pose${customer.jobs.length > 1 ? 's' : ''}`,
                        customer.defaultTension ? `tension habituelle ${customer.defaultTension} kg` : null,
                        `reste dû ${formatEuros(due)}`,
                    ].filter(Boolean).join(' · ')}
                />

                <section className="mb-10">
                    <CustomerForm customer={{
                        id: customer.id,
                        firstName: customer.firstName,
                        lastName: customer.lastName,
                        phone: customer.phone,
                        email: customer.email,
                        sport: customer.sport,
                    }} />
                </section>

                <section>
                    <div className={pageStyles.sectionHeader}>
                        <h2 className={pageStyles.sectionTitle}>Historique</h2>
                        <span className={pageStyles.countBadge}>{customer.jobs.length}</span>
                    </div>
                    {customer.jobs.length === 0 ? (
                        <div className={pageStyles.emptyState}>Aucune pose pour ce client.</div>
                    ) : (
                        <div className="space-y-4">
                            {customer.jobs.map((job) => (
                                <JobRow key={job.id} job={{
                                    ...job,
                                    createdAt: job.createdAt.toISOString(),
                                    customer: {
                                        id: customer.id,
                                        firstName: customer.firstName,
                                        lastName: customer.lastName,
                                        phone: customer.phone,
                                        sport: customer.sport,
                                    },
                                }} />
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    )
}
