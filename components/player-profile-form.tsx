'use client'

import { useState } from 'react'
import { Check, Copy, Save, UserRound } from 'lucide-react'
import { updatePlayerProfile } from '@/app/(atelier)/player/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { Input } from '@/components/input'
import { onFormSubmit } from '@/lib/utils'

type Profile = { firstName: string; lastName: string; email: string; phone: string }

const labelStyle = 'block text-sm font-semibold text-ink dark:text-white'

export function PlayerProfileForm({ profile, reference }: { profile: Profile; reference: string | null }) {
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [pending, setPending] = useState(false)
    const [copied, setCopied] = useState(false)

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSuccess('')
        setPending(true)
        try {
            const result = await updatePlayerProfile(formData)
            if (result.ok) setSuccess('Fiche enregistrée.')
            else setError(result.error)
        } catch {
            setError('Impossible d’enregistrer la fiche. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <Card id="profile" className="sport-panel scroll-mt-24">
            <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                    <UserRound className="h-5 w-5 text-acid-soft" aria-hidden="true" />
                    Ma fiche
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 p-5 sm:p-6">
                {reference && (
                    <div className="flex flex-col gap-3 border border-line bg-surface-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-muted">Votre référence client</p>
                            <p className="font-display text-2xl font-bold tabular-nums text-ink dark:text-white">{reference}</p>
                            <p className="text-xs text-muted">Votre cordeur peut l’utiliser pour vous inviter.</p>
                        </div>
                        <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(reference).then(() => setCopied(true), () => {})} className="gap-2">
                            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                            {copied ? 'Copiée' : 'Copier'}
                        </Button>
                    </div>
                )}
                <form onSubmit={onFormSubmit(handleSubmit)} className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-2">
                        <label htmlFor="player-first-name" className={labelStyle}>Prénom</label>
                        <Input id="player-first-name" name="firstName" defaultValue={profile.firstName} autoComplete="given-name" maxLength={80} required />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="player-last-name" className={labelStyle}>Nom</label>
                        <Input id="player-last-name" name="lastName" defaultValue={profile.lastName} autoComplete="family-name" maxLength={80} />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="player-email" className={labelStyle}>E-mail</label>
                        <Input id="player-email" name="email" type="email" defaultValue={profile.email} autoComplete="email" maxLength={254} required />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="player-phone" className={labelStyle}>Téléphone</label>
                        <Input id="player-phone" name="phone" type="tel" inputMode="tel" defaultValue={profile.phone} autoComplete="tel" maxLength={30} />
                    </div>
                    <div className="space-y-3 md:col-span-2">
                        {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                        {success && <p role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white">{success}</p>}
                        <Button type="submit" disabled={pending} className="gap-2">
                            <Save className="h-4 w-4" aria-hidden="true" />
                            {pending ? 'Enregistrement…' : 'Enregistrer ma fiche'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}
