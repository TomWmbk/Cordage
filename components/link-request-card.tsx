'use client'

import { useState } from 'react'
import { acceptLinkRequest, declineLinkRequest } from '@/app/(atelier)/demandes/actions'
import { ActionButton } from '@/components/action-button'
import { Button } from '@/components/button'
import { SPORTS, customerDisplayName } from '@/lib/domain'
import { inputStyles } from '@/lib/styles'
import { onFormSubmit } from '@/lib/utils'

type Candidate = { id: number; firstName: string; lastName: string | null; sport: string }

export function LinkRequestCard({ requestId, player, candidates, suggestedId }: {
    requestId: number
    player: { name: string; reference: string | null; email: string | null; phone: string | null }
    candidates: Candidate[]
    suggestedId: number | null
}) {
    const [target, setTarget] = useState(suggestedId?.toString() ?? 'new')
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)

    const handleAccept = async (formData: FormData) => {
        setError('')
        setPending(true)
        try {
            const result = await acceptLinkRequest(requestId, formData)
            if (!result.ok) setError(result.error)
        } catch {
            setError('Validation impossible. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <article className="border border-line bg-surface p-4">
            <p className="font-display text-xl font-bold uppercase text-ink dark:text-white">{player.name}</p>
            <p className="text-xs text-muted">{[player.reference, player.email, player.phone].filter(Boolean).join(' · ')}</p>
            <form onSubmit={onFormSubmit(handleAccept)} className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className={target === 'new' ? '' : 'sm:col-span-2'}>
                    <label htmlFor={`link-target-${requestId}`} className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted">Fiche client</label>
                    <select id={`link-target-${requestId}`} name="customerId" value={target} onChange={(event) => setTarget(event.target.value)} className={inputStyles}>
                        <option value="new">Créer une nouvelle fiche</option>
                        {candidates.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>{customerDisplayName(candidate)} ({candidate.sport})</option>
                        ))}
                    </select>
                </div>
                {target === 'new' && (
                    <div>
                        <label htmlFor={`link-sport-${requestId}`} className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted">Sport</label>
                        <select id={`link-sport-${requestId}`} name="sport" required defaultValue="" className={inputStyles}>
                            <option value="" disabled>Choisir…</option>
                            {SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                        </select>
                    </div>
                )}
                <div className="flex flex-wrap items-start gap-2 sm:col-span-2">
                    <Button type="submit" size="sm" disabled={pending}>{pending ? 'Validation…' : 'Valider la liaison'}</Button>
                    <ActionButton action={declineLinkRequest.bind(null, requestId)} confirmMessage="Refuser cette demande ?" variant="ghost">Refuser</ActionButton>
                </div>
                {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-300">{error}</p>}
            </form>
        </article>
    )
}
