import Link from 'next/link'
import { db } from '@/lib/db'
import { Header } from '@/components/header'
import { PageIntro } from '@/components/page-intro'
import { ActionButton } from '@/components/action-button'
import { LinkRequestCard } from '@/components/link-request-card'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { calculateJobPrice, customerDisplayName, formatEuros, formatUserReference, matchingCustomers } from '@/lib/domain'
import { acceptStringingRequest, cancelInvite, declineStringingRequest } from './actions'

export default async function DemandesPage() {
    const stringer = await requireRole('stringer')

    const [stringingRequests, linkRequests, invites, candidates] = await Promise.all([
        db.stringingRequest.findMany({
            where: { stringerId: stringer.id, status: 'pending' },
            orderBy: { createdAt: 'asc' },
            include: { customer: { select: { id: true, firstName: true, lastName: true } } },
        }),
        db.linkRequest.findMany({
            where: { stringerId: stringer.id, initiatedBy: 'player' },
            orderBy: { createdAt: 'asc' },
            include: { player: { select: { username: true, referenceCode: true, firstName: true, lastName: true, email: true, phone: true } } },
        }),
        db.linkRequest.findMany({
            where: { stringerId: stringer.id, initiatedBy: 'stringer' },
            include: { player: { select: { username: true, referenceCode: true } }, customer: { select: { id: true, firstName: true, lastName: true } } },
        }),
        db.customer.findMany({
            where: { userId: stringer.id, playerId: null },
            orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
            select: { id: true, firstName: true, lastName: true, sport: true },
        }),
    ])

    const referenceIds = stringingRequests.flatMap((request) => request.stringReferenceId ?? [])
    const references = await db.stringReference.findMany({
        where: { userId: stringer.id, id: { in: referenceIds } },
        select: { id: true, brand: true, model: true, gauge: true, price: true, isInStock: true },
    })
    const referenceById = new Map(references.map((reference) => [reference.id, reference]))

    return (
        <div className={pageStyles.wrapper}>
            <Header />
            <main className={pageStyles.container}>
                <PageIntro
                    eyebrow="Boîte de réception"
                    title="Demandes"
                    description="Acceptez les cordages demandés par vos clients et validez les comptes qui veulent se lier à votre atelier."
                />

                <section className="mb-12">
                    <div className={pageStyles.sectionHeader}>
                        <h2 className={pageStyles.sectionTitle}>Demandes de cordage</h2>
                        <span className={pageStyles.countBadge}>{stringingRequests.length}</span>
                    </div>
                    {stringingRequests.length === 0 ? (
                        <div className={pageStyles.emptyState}>Aucune demande de cordage en attente.</div>
                    ) : (
                        <div className="space-y-4">
                            {stringingRequests.map((request) => {
                                const reference = request.stringReferenceId ? referenceById.get(request.stringReferenceId) : undefined
                                const stringLabel = request.stringSource === 'player'
                                    ? `Cordage du client${request.playerStringName ? ` · ${request.playerStringName}` : ''}`
                                    : reference ? [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') : 'Cordage atelier supprimé'
                                const estimate = calculateJobPrice({ laborPrice: stringer.laborPrice, stringPrice: reference?.price ?? null, stringSource: request.stringSource === 'player' ? 'player' : 'shop', discount: 0 })
                                return (
                                    <article key={request.id} className="flex flex-col gap-4 border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between">
                                        <div className="min-w-0">
                                            <Link href={`/clients/${request.customer.id}`} className="font-display text-xl font-bold uppercase text-ink hover:underline dark:text-white">{customerDisplayName(request.customer)}</Link>
                                            <p className="text-sm text-ink dark:text-stone-200">
                                                {request.sport} · Raquette {[request.racketBrand, request.racketModel].filter(Boolean).join(' ')} · {request.tension} kg
                                            </p>
                                            <p className="text-xs text-muted">
                                                {stringLabel}{reference && !reference.isInStock ? ' (plus en stock)' : ''} · {formatEuros(estimate)} · {request.createdAt.toLocaleDateString('fr-FR')}
                                            </p>
                                            {request.message && <p className="mt-2 border-l-2 border-acid pl-3 text-sm italic text-muted">« {request.message} »</p>}
                                        </div>
                                        <div className="flex shrink-0 flex-wrap items-start gap-2">
                                            <ActionButton action={acceptStringingRequest.bind(null, request.id)} variant="default" pendingLabel="Ajout…">Accepter</ActionButton>
                                            <ActionButton action={declineStringingRequest.bind(null, request.id)} confirmMessage="Refuser cette demande ? Le client sera prévenu." variant="ghost">Refuser</ActionButton>
                                        </div>
                                    </article>
                                )
                            })}
                        </div>
                    )}
                </section>

                <section className="mb-12">
                    <div className={pageStyles.sectionHeader}>
                        <h2 className={pageStyles.sectionTitle}>Comptes à lier</h2>
                        <span className={pageStyles.countBadge}>{linkRequests.length}</span>
                    </div>
                    {linkRequests.length === 0 ? (
                        <div className={pageStyles.emptyState}>
                            Aucun client en attente. Donnez votre référence <strong className="text-ink dark:text-white">{formatUserReference(stringer)}</strong> à vos clients pour qu’ils vous ajoutent.
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {linkRequests.map((request) => {
                                const { player } = request
                                const name = customerDisplayName({ firstName: player.firstName ?? player.username, lastName: player.lastName })
                                const [suggested] = matchingCustomers(candidates, player.firstName ?? player.username, player.lastName)
                                return (
                                    <LinkRequestCard
                                        key={request.id}
                                        requestId={request.id}
                                        player={{ name, reference: formatUserReference(player), email: player.email, phone: player.phone }}
                                        candidates={candidates}
                                        suggestedId={suggested?.id ?? null}
                                    />
                                )
                            })}
                        </div>
                    )}
                </section>

                {invites.length > 0 && (
                    <section>
                        <div className={pageStyles.sectionHeader}>
                            <h2 className={pageStyles.sectionTitle}>Invitations envoyées</h2>
                            <span className={pageStyles.countBadge}>{invites.length}</span>
                        </div>
                        <ul className="divide-y divide-line border border-line bg-surface">
                            {invites.map((invite) => (
                                <li key={invite.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-sm">
                                        Fiche <strong>{invite.customer ? customerDisplayName(invite.customer) : '—'}</strong> → compte {formatUserReference(invite.player)}, en attente
                                    </p>
                                    <ActionButton action={cancelInvite.bind(null, invite.id)} variant="ghost">Annuler</ActionButton>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </main>
        </div>
    )
}
