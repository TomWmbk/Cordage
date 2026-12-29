'use client'

import { setJobPayment, toggleJobStatus } from '@/app/actions'
import { Input } from '@/components/input'
import { paymentForJob } from '@/lib/customer-balance'
import { Button } from '@/components/button'
import { Hammer, Euro, CheckCircle2, Clock, PackageCheck, UserRound, Pencil, MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { DeleteJobButton } from '@/components/delete-job-button'
import { cn, onFormSubmit } from '../lib/utils'
import { canToggleJobStatus, customerDisplayName, formatEuros, jobStringLabel, whatsappLink, type JobStatusField } from '@/lib/domain'
import { renderReadyMessage } from '@/lib/ready-message'
import { JOB_STATE_LABELS, jobState, type JobState } from '@/lib/activity-stats'
import { useSession } from 'next-auth/react'
import { useState, useTransition } from 'react'

const STATE_STYLES: Record<JobState, { dot: string; text: string }> = {
    'todo': { dot: 'status-dot--todo', text: 'text-clay' },
    'ready-unpaid': { dot: 'status-dot--ready', text: 'text-acid' },
    'ready-paid': { dot: 'status-dot--ready', text: 'text-acid' },
    'returned-unpaid': { dot: 'status-dot--returned', text: 'text-greenset' },
    'closed': { dot: 'status-dot--done', text: 'text-muted' },
}

interface JobRowProps {
    readyTemplate: string | null
    job: {
        id: number
        customer: {
            id: number
            firstName: string
            lastName: string | null
            phone?: string | null
        }
        sport: string
        tension: string
        racketBrand: string
        racketModel: string | null
        price: number
        createdAt: Date | string
        isDone: boolean
        receivedCents: number | null
        creditAppliedCents: number
        isPaid: boolean
        isReturned: boolean
        stringName: string | null
        stringSource: string
        crossStringName?: string | null
        crossStringSource?: string | null
    }
}

export function JobRow({ job, readyTemplate }: JobRowProps) {
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [paymentOpen, setPaymentOpen] = useState(false)
    const payment = paymentForJob(job)
    const { data: session } = useSession()
    const readyLink = job.isDone && !job.isReturned && job.customer.phone
        ? whatsappLink(job.customer.phone, renderReadyMessage(readyTemplate, {
            ...job,
            dueCents: payment.dueCents,
            customerFirstName: job.customer.firstName,
            atelierName: session?.user?.name ?? 'Votre cordeur',
        }))
        : null
    const state = jobState(job)
    const statusLabel = JOB_STATE_LABELS[state].one

    const canToggleDone = canToggleJobStatus(job, 'isDone')
    const canToggleReturned = canToggleJobStatus(job, 'isReturned')

    const toggle = (field: JobStatusField) => {
        setError('')
        setNotice('')
        startTransition(async () => {
            try {
                const result = await toggleJobStatus(job.id, field, !job[field])
                if (!result.ok) setError(result.error)
                else if (result.data.notification === 'sent') setNotice('Client prévenu par e-mail.')
                else if (result.data.notification === 'failed') setError('Raquette marquée faite, mais l’e-mail au client n’a pas pu partir.')
            } catch {
                setError('Mise à jour impossible. Réessayez.')
            }
        })
    }

    const savePayment = async (formData: FormData) => {
        setError('')
        setNotice('')
        startTransition(async () => {
            try {
                const result = await setJobPayment(job.id, formData)
                if (!result.ok) setError(result.error)
                else {
                    setPaymentOpen(false)
                    setNotice('Encaissement enregistré.')
                }
            } catch {
                setError('Encaissement impossible. Réessayez.')
            }
        })
    }

    return (
        <article aria-busy={isPending} className="group relative flex flex-col justify-between gap-4 overflow-hidden border border-line bg-surface p-4 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_12px_30px_color-mix(in_srgb,var(--foreground)_7%,transparent)] md:flex-row md:items-center dark:hover:border-acid/50">

            {/* Left: Info */}
            <div className="flex w-full min-w-0 items-start gap-3 md:w-auto md:items-center md:gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center" title={statusLabel}>
                    <span className={cn('status-dot', STATE_STYLES[state].dot)}>
                        {state === 'closed' && <CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                    </span>
                    <span className="sr-only">{statusLabel}</span>
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <h3 className="font-display text-xl font-bold uppercase tracking-tight text-ink dark:text-white">
                            <Link href={`/clients/${job.customer.id}`} className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid">
                                {customerDisplayName(job.customer)}
                            </Link>
                        </h3>
                        <Link
                            href={`/dashboard?edit=${job.id}`}
                            scroll={false}
                            className="p-1 text-muted transition-colors hover:bg-acid/20 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:hover:text-white"
                            title="Modifier"
                            aria-label="Modifier ce cordage"
                        >
                            <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <DeleteJobButton jobId={job.id} onError={setError} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span className="font-bold uppercase tracking-wide text-ink dark:text-stone-200">{job.sport}</span>
                        <span>•</span>
                        <span>{job.tension} kg</span>
                        <span>•</span>
                        <span>Raquette {job.racketBrand} {job.racketModel}</span>
                        <span>•</span>
                        <span>{formatEuros(job.price)}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                            {job.stringSource === 'player'
                                ? <UserRound className="h-3 w-3" aria-hidden="true" />
                                : <PackageCheck className="h-3 w-3" aria-hidden="true" />}
                            {job.crossStringSource
                                ? `Hybride · ${jobStringLabel(job)}`
                                : job.stringSource === 'player'
                                    ? `Bobine joueur${job.stringName && job.stringName !== 'Bobine du joueur' ? ` · ${job.stringName}` : ''}`
                                    : job.stringName || 'Cordage atelier'}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {(() => {
                                const d = new Date(job.createdAt)
                                return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`
                            })()}
                        </span>
                    </div>
                    <p className={cn('mt-2 text-xs font-bold', STATE_STYLES[state].text)}>{statusLabel}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        {payment.creditCents > 0 && <span>Crédit utilisé {formatEuros(payment.creditCents / 100)}</span>}
                        {payment.receivedCents > 0 && <span>Reçu {formatEuros(payment.receivedCents / 100)}</span>}
                        {payment.dueCents > 0 && (job.isReturned
                            ? <span className="font-bold text-red-700 dark:text-red-300">Solde {formatEuros(-payment.dueCents / 100)}</span>
                            : <span>Reste à régler {formatEuros(payment.dueCents / 100)}</span>)}
                        <button type="button" aria-expanded={paymentOpen} onClick={() => setPaymentOpen(!paymentOpen)} className="font-semibold text-ink underline underline-offset-4 dark:text-white">
                            {paymentOpen ? 'Fermer' : payment.receivedCents > 0 ? 'Corriger le montant reçu' : 'Saisir le montant reçu'}
                        </button>
                    </div>
                    {paymentOpen && (
                        <form onSubmit={onFormSubmit(savePayment)} className="mt-2 flex flex-wrap items-end gap-2">
                            <label className="grid gap-1 text-xs">
                                Total reçu pour cette pose (€)
                                <Input name="received" inputMode="decimal" defaultValue={(payment.receivedCents / 100 || payment.dueCents / 100).toFixed(2)} required className="h-9 w-36" />
                            </label>
                            <Button size="sm" type="submit" disabled={isPending}>Enregistrer</Button>
                        </form>
                    )}
                    {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
                    {notice && <p role="status" className="mt-2 text-sm text-ink dark:text-white">{notice}</p>}
                    {readyLink && (
                        <a href={readyLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:text-white">
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Prévenir sur WhatsApp
                        </a>
                    )}
                </div>
            </div>

            {/* Right: Actions */}
            <div className="grid w-full grid-cols-3 gap-2 md:flex md:w-auto md:justify-end">

                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggle('isDone')}
                    disabled={isPending || !canToggleDone}
                    title={!canToggleDone ? 'Marquez d’abord la raquette comme non rendue' : undefined}
                    aria-label={job.isDone ? 'Marquer comme non fait' : 'Marquer comme fait'}
                    aria-pressed={job.isDone}
                    className={cn(
                        "min-w-0 gap-1.5 px-2 md:px-3",
                        job.isDone
                            ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 hover:text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/50 dark:hover:text-blue-300"
                            : "text-muted hover:text-ink dark:hover:text-white"
                    )}
                >
                    <Hammer className="w-4 h-4" />
                    <span>Fait</span>
                </Button>

                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                        if (job.isPaid && (payment.creditCents > 0 || payment.receivedCents > Math.round(job.price * 100))) setPaymentOpen(true)
                        else toggle('isPaid')
                    }}
                    disabled={isPending}
                    aria-label={job.isPaid ? 'Marquer comme non payé' : 'Marquer comme payé'}
                    aria-pressed={job.isPaid}
                    className={cn(
                        "min-w-0 gap-1.5 px-2 md:px-3",
                        job.isPaid
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/50 dark:hover:text-emerald-300"
                            : "text-muted hover:text-ink dark:hover:text-white"
                    )}
                >
                    <Euro className="w-4 h-4" />
                    <span>Payé</span>
                </Button>

                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggle('isReturned')}
                    disabled={isPending || !canToggleReturned}
                    title={!canToggleReturned ? 'Marquez d’abord la raquette comme faite' : undefined}
                    aria-label={job.isReturned ? 'Marquer comme non rendu' : 'Marquer comme rendu'}
                    aria-pressed={job.isReturned}
                    className={cn(
                        "min-w-0 gap-1.5 px-2 md:px-3",
                        job.isReturned
                            ? "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100 hover:text-orange-800 dark:bg-orange-900/30 dark:border-orange-800 dark:text-orange-400 dark:hover:bg-orange-900/50 dark:hover:text-orange-300"
                            : "text-muted hover:text-ink dark:hover:text-white"
                    )}
                >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Rendu</span>
                </Button>

            </div>
        </article>
    )
}
