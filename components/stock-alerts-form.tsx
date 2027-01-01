'use client'

import { useState } from 'react'
import { Bell, Save } from 'lucide-react'
import { updateStockAlerts } from '@/app/(atelier)/settings/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { Input } from '@/components/input'
import { MAX_ALERT_POSES, stockLevel } from '@/lib/reel-stock'
import { cn, onFormSubmit } from '@/lib/utils'

type AlertReference = { id: number; name: string; poses: number | null; lowStockPoses: number | null; lowStockEmail: boolean }

export function StockAlertsForm({ lowStockPoses, email, references }: { lowStockPoses: number; email: string | null; references: AlertReference[] }) {
    const [general, setGeneral] = useState(String(lowStockPoses))
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSuccess('')
        setSubmitting(true)
        try {
            const result = await updateStockAlerts(formData)
            if (result.ok) setSuccess('Alertes enregistrées.')
            else setError(result.error)
        } catch {
            setError('Impossible d’enregistrer les alertes. Réessayez.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Card id="alertes-stock" className="sport-panel scroll-mt-24 lg:col-span-2">
            <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                    <Bell className="h-5 w-5 text-acid-soft" aria-hidden="true" />
                    Alertes de stock
                </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
                <form onSubmit={onFormSubmit(handleSubmit)} className="space-y-5">
                    <div className="space-y-2">
                        <label htmlFor="low-stock-poses" className="block text-sm font-semibold text-ink dark:text-white">M’alerter sous</label>
                        <div className="flex items-center gap-3">
                            <Input id="low-stock-poses" name="lowStockPoses" type="number" min="0" max={MAX_ALERT_POSES} step="1" value={general} onChange={(event) => setGeneral(event.target.value)} required className="w-24 font-display text-xl font-semibold tabular-nums" />
                            <span className="text-sm">poses restantes</span>
                        </div>
                        <p className="text-sm leading-6 text-muted">L’alerte s’affiche sur le plan de travail et dans le stock. Mettez 0 pour ne pas en recevoir.</p>
                    </div>

                    {references.length > 0 && (
                        <fieldset>
                            <legend className="text-sm font-semibold text-ink dark:text-white">Par cordage</legend>
                            <p className="mt-1 text-sm leading-6 text-muted">
                                Laissez le seuil vide pour suivre le réglage général.{' '}
                                {email ? <>Les e-mails partent à {email}.</> : 'Pour recevoir les e-mails, ajoutez une adresse à votre profil.'}
                            </p>
                            <ul className="mt-3 divide-y divide-line border-y border-line">
                                {references.map((reference) => {
                                    const low = reference.poses !== null && stockLevel(reference.poses, reference.lowStockPoses ?? lowStockPoses) === 'low'
                                    return (
                                        <li key={reference.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 py-3 sm:gap-x-4">
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold break-words text-ink dark:text-white">{reference.name}</p>
                                                <p className={cn('text-xs', low ? 'font-semibold text-red-700 dark:text-red-300' : 'text-muted')}>
                                                    {reference.poses === null ? 'Quantité non suivie' : `${reference.poses} pose${reference.poses > 1 ? 's' : ''} restante${reference.poses > 1 ? 's' : ''}`}
                                                </p>
                                            </div>
                                            <Input name={`threshold_${reference.id}`} type="number" min="0" max={MAX_ALERT_POSES} step="1" defaultValue={reference.lowStockPoses ?? ''} placeholder={general} aria-label={`Seuil pour ${reference.name}, en poses`} className="w-20 tabular-nums" />
                                            <label className="flex min-h-11 items-center gap-2 text-sm">
                                                <input type="checkbox" name={`email_${reference.id}`} defaultChecked={reference.lowStockEmail} aria-label={`E-mail pour ${reference.name}`} className="h-5 w-5 accent-[var(--accent)]" />
                                                E-mail
                                            </label>
                                        </li>
                                    )
                                })}
                            </ul>
                        </fieldset>
                    )}
                    {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                    {success && <p role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white">{success}</p>}
                    <Button type="submit" disabled={submitting} className="w-full gap-2 sm:w-auto">
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {submitting ? 'Enregistrement…' : 'Enregistrer les alertes'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}
