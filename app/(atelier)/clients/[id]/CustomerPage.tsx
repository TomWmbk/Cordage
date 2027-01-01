import { balanceLabel, customerBalance, settleJobs } from '@/lib/customer-balance'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { PageIntro } from '@/components/page-intro'
import { JobRow } from '@/components/job-row'
import { CustomerForm } from '@/components/customer-form'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { customerDisplayName, formatUserReference } from '@/lib/domain'
import { ActionButton } from '@/components/action-button'
import { ReferenceForm } from '@/components/reference-form'
import { cancelInvite, inviteClient, unlinkClient } from '@/app/(atelier)/demandes/actions'

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: userId, readyMessage } = await requireRole('stringer')
    const customerId = Number((await params).id)
    if (!Number.isSafeInteger(customerId) || customerId <= 0) notFound()

    const customer = await db.customer.findFirst({
        where: { id: customerId, userId },
        include: {
            jobs: { orderBy: { createdAt: 'desc' } },
            player: { select: { username: true, referenceCode: true } },
            linkRequests: { where: { initiatedBy: 'stringer' }, select: { id: true, player: { select: { username: true, referenceCode: true } } } },
        },
    })
    if (!customer) notFound()

    const balance = customerBalance(customer.jobs)
    const name = customerDisplayName(customer)

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow={customer.sport}
                title={name}
                description={[
                    `${customer.jobs.length} pose${customer.jobs.length > 1 ? 's' : ''}`,
                    customer.defaultTension ? `tension habituelle ${customer.defaultTension} kg` : null,
                    balanceLabel(balance),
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

            <section className="mb-10 border border-line bg-surface p-5" aria-labelledby="customer-account">
                <h2 id="customer-account" className="font-display text-2xl font-bold uppercase">Compte client</h2>
                {customer.player ? (
                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm">Lié au compte <strong>{formatUserReference(customer.player)}</strong> : le client suit ses raquettes et peut vous envoyer des demandes.</p>
                        <ActionButton action={unlinkClient.bind(null, customer.id)} confirmMessage="Délier ce compte ? Le client ne verra plus ses raquettes chez vous." variant="ghost">Délier</ActionButton>
                    </div>
                ) : customer.linkRequests[0] ? (
                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm">Invitation envoyée à <strong>{formatUserReference(customer.linkRequests[0].player)}</strong>, en attente de son acceptation.</p>
                        <ActionButton action={cancelInvite.bind(null, customer.linkRequests[0].id)} variant="ghost">Annuler</ActionButton>
                    </div>
                ) : (
                    <div className="mt-3 space-y-2">
                        <p className="text-sm text-muted">Si ce client a un compte Cordage, invitez-le avec sa référence : il suivra ses raquettes depuis son espace.</p>
                        <ReferenceForm id="customer-invite" action={inviteClient.bind(null, customer.id)} label="Référence du client" placeholder="lea#1234" submitLabel="Inviter" successMessage="Invitation envoyée. Le client doit l’accepter." />
                    </div>
                )}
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
                        {settleJobs(customer.jobs).map((job) => (
                            <JobRow key={job.id} readyTemplate={readyMessage} job={{
                                ...job,
                                createdAt: job.createdAt.toISOString(),
                                customer: {
                                    id: customer.id,
                                    firstName: customer.firstName,
                                    lastName: customer.lastName,
                                    phone: customer.phone,
                                },
                            }} />
                        ))}
                    </div>
                )}
            </section>
        </main>
    )
}
