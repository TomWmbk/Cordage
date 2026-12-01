import Link from 'next/link'
import { Send } from 'lucide-react'
import { db } from '@/lib/db'
import { Header } from '@/components/header'
import { PageIntro } from '@/components/page-intro'
import { PlayerProfileForm } from '@/components/player-profile-form'
import { ActionButton } from '@/components/action-button'
import { ReferenceForm } from '@/components/reference-form'
import { AccountSecurityForm } from '@/components/account-security-form'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { formatEuros, formatUserReference } from '@/lib/domain'
import { acceptLinkInvite, cancelLinkRequest, cancelStringingRequest, declineLinkInvite, requestLink, unlinkStringer } from './actions'

const requestStatus: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    declined: 'Refusée',
    cancelled: 'Annulée',
}

function jobStatus(job: { isDone: boolean; isPaid: boolean; isReturned: boolean }) {
    if (job.isReturned) return 'Rendue'
    if (job.isDone) return job.isPaid ? 'Prête · payée' : 'Prête'
    return 'En cours'
}

const sectionStyle = 'border border-line bg-surface p-5'
const rowStyle = 'flex flex-col gap-3 border-t border-line py-3 first:border-t-0 sm:flex-row sm:items-center sm:justify-between'

export default async function PlayerPage() {
    const player = await requireRole('player')

    const [stringers, invites, sentRequests, jobs, requests] = await Promise.all([
        db.customer.findMany({
            where: { playerId: player.id },
            select: { id: true, user: { select: { username: true, referenceCode: true } } },
        }),
        db.linkRequest.findMany({
            where: { playerId: player.id, initiatedBy: 'stringer' },
            select: { id: true, stringer: { select: { username: true } } },
        }),
        db.linkRequest.findMany({
            where: { playerId: player.id, initiatedBy: 'player' },
            select: { id: true, stringer: { select: { username: true, referenceCode: true } } },
        }),
        db.racketJob.findMany({
            where: { customer: { playerId: player.id } },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: {
                id: true, racketBrand: true, racketModel: true, tension: true, stringName: true, price: true,
                isDone: true, isPaid: true, isReturned: true, createdAt: true, user: { select: { username: true } },
            },
        }),
        db.stringingRequest.findMany({
            where: { customer: { playerId: player.id } },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: { id: true, racketBrand: true, racketModel: true, tension: true, status: true, createdAt: true, stringer: { select: { username: true } } },
        }),
    ])

    return (
        <div className={pageStyles.wrapper}>
            <Header />
            <main className={pageStyles.container}>
                <PageIntro
                    eyebrow="Espace client"
                    title={`Bonjour ${player.firstName ?? player.username}`}
                    description="Suivez vos raquettes, vos cordeurs et vos demandes de cordage."
                    action={stringers.length > 0 ? (
                        <Link href="/player/demande" className="inline-flex h-11 items-center gap-2 border border-ink bg-ink px-4 text-sm font-bold text-white shadow-[3px_3px_0_var(--accent)] dark:border-acid dark:bg-acid dark:text-acid-ink">
                            <Send className="h-4 w-4" aria-hidden="true" /> Demander un cordage
                        </Link>
                    ) : undefined}
                />

                <div className="grid items-start gap-6 lg:grid-cols-2">
                    <section className="space-y-6">
                        <section className={sectionStyle} aria-labelledby="player-rackets">
                            <h2 id="player-rackets" className="font-display text-2xl font-bold uppercase">Mes raquettes</h2>
                            {jobs.length === 0 ? (
                                <p className="mt-3 text-sm text-muted">Les raquettes enregistrées par vos cordeurs apparaîtront ici.</p>
                            ) : (
                                <ul className="mt-3">
                                    {jobs.map((job) => (
                                        <li key={job.id} className={rowStyle}>
                                            <div>
                                                <p className="font-semibold text-ink dark:text-white">{[job.racketBrand, job.racketModel].filter(Boolean).join(' ')}</p>
                                                <p className="text-xs text-muted">
                                                    {[job.stringName === 'Bobine du joueur' ? 'Votre cordage' : job.stringName, `${job.tension} kg`, job.user.username, job.createdAt.toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3 text-sm">
                                                <span className="tabular-nums">{formatEuros(job.price)}</span>
                                                <span className="border border-line px-2 py-0.5 text-xs font-bold">{jobStatus(job)}</span>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className={sectionStyle} aria-labelledby="player-requests">
                            <h2 id="player-requests" className="font-display text-2xl font-bold uppercase">Mes demandes</h2>
                            {requests.length === 0 ? (
                                <p className="mt-3 text-sm text-muted">Aucune demande de cordage pour l’instant.</p>
                            ) : (
                                <ul className="mt-3">
                                    {requests.map((request) => (
                                        <li key={request.id} className={rowStyle}>
                                            <div>
                                                <p className="font-semibold text-ink dark:text-white">{[request.racketBrand, request.racketModel].filter(Boolean).join(' ')} · {request.tension} kg</p>
                                                <p className="text-xs text-muted">{request.stringer.username} · {request.createdAt.toLocaleDateString('fr-FR')}</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="border border-line px-2 py-0.5 text-xs font-bold">{requestStatus[request.status] ?? request.status}</span>
                                                {request.status === 'pending' && (
                                                    <ActionButton action={cancelStringingRequest.bind(null, request.id)} confirmMessage="Annuler cette demande ?" variant="ghost">Annuler</ActionButton>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className={sectionStyle} aria-labelledby="player-stringers">
                            <h2 id="player-stringers" className="font-display text-2xl font-bold uppercase">Mes cordeurs</h2>
                            <ul className="mt-3">
                                {invites.map((invite) => (
                                    <li key={`invite-${invite.id}`} className={rowStyle}>
                                        <p className="text-sm"><strong>{invite.stringer.username}</strong> vous invite à lier votre compte.</p>
                                        <div className="flex gap-2">
                                            <ActionButton action={acceptLinkInvite.bind(null, invite.id)} variant="default">Accepter</ActionButton>
                                            <ActionButton action={declineLinkInvite.bind(null, invite.id)} variant="ghost">Refuser</ActionButton>
                                        </div>
                                    </li>
                                ))}
                                {stringers.map((link) => (
                                    <li key={`linked-${link.id}`} className={rowStyle}>
                                        <p className="text-sm"><strong>{link.user.username}</strong> <span className="text-muted">{formatUserReference(link.user)}</span></p>
                                        <ActionButton action={unlinkStringer.bind(null, link.id)} confirmMessage={`Délier votre compte de ${link.user.username} ? Vous ne verrez plus vos raquettes chez ce cordeur.`} variant="ghost">Délier</ActionButton>
                                    </li>
                                ))}
                                {sentRequests.map((request) => (
                                    <li key={`sent-${request.id}`} className={rowStyle}>
                                        <p className="text-sm">Demande envoyée à <strong>{request.stringer.username}</strong>, en attente de validation.</p>
                                        <ActionButton action={cancelLinkRequest.bind(null, request.id)} variant="ghost">Annuler</ActionButton>
                                    </li>
                                ))}
                            </ul>
                            {stringers.length + invites.length + sentRequests.length === 0 && (
                                <p className="mt-3 text-sm text-muted">Ajoutez votre cordeur avec sa référence : il la trouve dans ses paramètres.</p>
                            )}
                            <div className="mt-4">
                                <ReferenceForm id="stringer-reference" action={requestLink} label="Ajouter un cordeur" placeholder="atelier#1234" submitLabel="Envoyer la demande" successMessage="Demande envoyée. Votre cordeur doit la valider." />
                            </div>
                        </section>
                    </section>

                    <section className="space-y-6">
                        <PlayerProfileForm
                            profile={{ firstName: player.firstName ?? '', lastName: player.lastName ?? '', email: player.email ?? '', phone: player.phone ?? '' }}
                            reference={formatUserReference(player)}
                        />
                        <AccountSecurityForm isPlayer />
                    </section>
                </div>
            </main>
        </div>
    )
}
