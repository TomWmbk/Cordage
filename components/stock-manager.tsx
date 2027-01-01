'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { Card, CardContent } from '@/components/card'
import { Button } from '@/components/button'
import { Input } from '@/components/input'
import { Plus, Pencil, Trash2, X, Search, CircleDotDashed } from 'lucide-react'
import { addReelPurchase, cancelReelPurchase, createStringReference, updateReelPurchase, updateStringReference, deleteStringReference } from '@/app/(atelier)/stock/actions'
import { stockLevel, summarizeReels } from '@/lib/reel-stock'
import { SPORTS, STRING_TYPES, formatEuros } from '@/lib/domain'
import { formatMetres, poseLength, type LengthsBySport } from '@/lib/string-lengths'
import { inputStyles } from '@/lib/styles'
import { onFormSubmit } from '@/lib/utils'

type ReelRow = { id: number; purchaseCents: number; lengthCm: number; remainingCm: number; createdAt: Date }

type StringReference = {
    id: number
    brand: string
    model: string
    gauge: string | null
    price: number
    reelCost: number | null
    jobsPerReel: number | null
    type: string | null
    isInStock: boolean
    lowStockEmail: boolean
    lowStockPoses: number | null
    sport: string | null
    purchases: ReelRow[]
}

const stockColors = {
    good: 'border-emerald-400/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
    warning: 'border-orange-400/50 bg-orange-500/10 text-orange-800 dark:text-orange-300',
    low: 'border-red-400/50 bg-red-500/10 text-red-800 dark:text-red-300',
    inactive: 'border-line bg-surface-strong text-muted',
}

export function StockManager({ initialStrings, lengths, lowStockPoses }: { initialStrings: StringReference[]; lengths: LengthsBySport; lowStockPoses: number }) {
    const [modal, setModal] = useState<'create' | 'edit' | 'restock' | null>(null)
    const [editingString, setEditingString] = useState<StringReference | null>(null)
    const [editingReel, setEditingReel] = useState<ReelRow | null>(null)
    const [searchTerm, setSearchTerm] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const lastPurchase = editingString?.purchases.at(-1)
    const reelDefaults = editingReel ?? lastPurchase
    const [cancellingReelId, setCancellingReelId] = useState<number | null>(null)
    const [purchaseFeedback, setPurchaseFeedback] = useState<{ referenceId: number; message: string; error: boolean } | null>(null)
    const closeButtonRef = useRef<HTMLButtonElement>(null)

    const filteredStrings = initialStrings.filter(s =>
        s.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.model.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSubmitting(true)
        try {
            const result = editingString && modal === 'restock'
                ? editingReel ? await updateReelPurchase(editingString.id, editingReel.id, formData) : await addReelPurchase(editingString.id, formData)
                : editingString ? await updateStringReference(editingString.id, formData) : await createStringReference(formData)
            if (!result.ok) {
                setError(result.error)
                return
            }
            setModal(null)
            setEditingString(null)
        } catch {
            setError('Impossible d’enregistrer cette référence. Réessayez.')
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id: number) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette référence ?')) return
        try {
            const result = await deleteStringReference(id)
            if (!result.ok) alert(result.error)
        } catch {
            alert('Suppression impossible. Réessayez.')
        }
    }

    const handleCancelPurchase = async (reference: StringReference, reel: ReelRow) => {
        if (!confirm(`Annuler l’achat de cette bobine de ${reference.brand} ${reference.model} à ${formatEuros(reel.purchaseCents / 100)} ?`)) return

        setCancellingReelId(reel.id)
        setPurchaseFeedback(null)
        try {
            const result = await cancelReelPurchase(reference.id, reel.id)
            setPurchaseFeedback({
                referenceId: reference.id,
                error: !result.ok,
                message: result.ok ? 'Achat annulé.' : result.error,
            })
        } catch {
            setPurchaseFeedback({ referenceId: reference.id, error: true, message: 'Impossible d’annuler cet achat. Réessayez.' })
        } finally {
            setCancellingReelId(null)
        }
    }

    const openReferenceModal = (str: StringReference, mode: 'edit' | 'restock', reel: ReelRow | null = null) => {
        setError('')
        setEditingReel(reel)
        setEditingString(str)
        setModal(mode)
    }

    const openCreateModal = () => {
        setError('')
        setEditingString(null)
        setModal('create')
    }

    useEffect(() => {
        if (!modal) return
        closeButtonRef.current?.focus()
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setModal(null)
        }
        document.addEventListener('keydown', closeOnEscape)
        return () => document.removeEventListener('keydown', closeOnEscape)
    }, [modal])

    return (
        <div className="motion-enter-delayed space-y-6">
            <div className="flex flex-col items-stretch justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input
                        aria-label="Rechercher un cordage"
                        placeholder="Rechercher un cordage..."
                        className="pl-9"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Button onClick={openCreateModal} className="w-full sm:w-auto">
                    <Plus className="w-4 h-4 mr-2" />
                    Ajouter une référence
                </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredStrings.map((str) => {
                    const poseCm = poseLength(lengths, str.sport)
                    const { remainingCm, poses, costPerPose } = summarizeReels(str.purchases, poseCm)
                    const currentReel = str.purchases.find((reel) => reel.remainingCm >= poseCm)
                    const status = poses !== null ? stockLevel(poses, str.lowStockPoses ?? lowStockPoses) : 'inactive'
                    const remainingLabel = remainingCm === null
                        ? 'Quantité non suivie'
                        : `${formatMetres(remainingCm)} · ${poses} pose${poses > 1 ? 's' : ''}`
                    const statusLabel = poses === 0 ? 'Rupture' : status === 'low' ? 'Stock bas' : status === 'warning' ? 'À surveiller' : null
                    return (
                        <Card key={str.id} className="group relative overflow-hidden transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-ink/40 hover:shadow-[0_16px_34px_color-mix(in_srgb,var(--foreground)_8%,transparent)] dark:hover:border-acid/50">
                            <CardContent className="p-4">
                                <div className="mb-2 flex items-start justify-between">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="grid h-11 w-11 shrink-0 place-items-center border border-ink/15 bg-ink/5 dark:border-white/15 dark:bg-white/5"><CircleDotDashed className="h-6 w-6" /></span>
                                        <div className="min-w-0">
                                            <h3 className="font-display text-xl font-bold uppercase leading-none text-ink dark:text-white">{str.brand}</h3>
                                            <p className="mt-1 truncate text-sm text-muted">{str.model}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                                        <Button aria-label={`Modifier ${str.brand} ${str.model}`} variant="ghost" size="icon" className="h-9 w-9 text-muted hover:text-ink dark:hover:text-acid" onClick={() => openReferenceModal(str, 'edit')}>
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                        {!str.purchases.length && (
                                            <Button aria-label={`Supprimer ${str.brand} ${str.model}`} variant="ghost" size="icon" className="h-9 w-9 text-muted hover:text-red-600 dark:hover:text-red-400" onClick={() => handleDelete(str.id)}>
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                                    {str.gauge && (
                                        <span className="border border-line bg-surface-strong px-2 py-1 text-muted">
                                            {str.gauge} mm
                                        </span>
                                    )}
                                    <span className="border border-line bg-surface-strong px-2 py-1 text-muted">{str.sport ?? 'Tous sports'}</span>
                                    {str.type && (
                                        <span className="border border-line bg-surface-strong px-2 py-1 text-muted">
                                            {str.type}
                                        </span>
                                    )}
                                    <span className={`border px-2 py-1 font-semibold ${stockColors[status]}`}>{statusLabel && `${statusLabel} · `}{remainingLabel}</span>
                                    {!str.isInStock && <span className="border border-line px-2 py-1">Désactivé</span>}
                                </div>

                                <div className="mt-5 flex items-end justify-between border-t border-line pt-4">
                                    <span className="eyebrow">Prix du cordage</span>
                                    <span className="metric-number font-display text-3xl font-bold leading-none text-ink dark:text-white">{formatEuros(str.price)}</span>
                                </div>
                                {currentReel && <p className="mt-3 text-xs text-muted">Bobine en cours · {formatEuros(currentReel.purchaseCents / 100)} à l’achat · {formatMetres(currentReel.remainingCm)} sur {formatMetres(currentReel.lengthCm)}</p>}
                                {costPerPose !== null && <p className="mt-1 text-xs text-muted">Coût moyen d’achat · {formatEuros(costPerPose)} / pose de {formatMetres(poseCm)}</p>}
                                {costPerPose === null && str.reelCost !== null && str.jobsPerReel && <p className="mt-3 text-xs text-muted">Coût estimé · {formatEuros(str.reelCost / str.jobsPerReel)} / pose</p>}
                                <Button variant="outline" size="sm" className="mt-4 w-full gap-1.5" onClick={() => openReferenceModal(str, 'restock')}>
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    {remainingCm === null ? 'Enregistrer une bobine' : 'Ajouter une bobine'}
                                </Button>
                                {str.purchases.length > 0 && (
                                    <details className="mt-3 text-xs text-muted">
                                        <summary className="cursor-pointer font-semibold">Historique des bobines ({str.purchases.length})</summary>
                                        <ul className="mt-2 space-y-1">
                                            {[...str.purchases].reverse().map((reel) => (
                                                <li key={reel.id} className="flex flex-wrap items-center justify-between gap-x-2 border-b border-line py-1">
                                                    <span>{new Date(reel.createdAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })} · {formatEuros(reel.purchaseCents / 100)} · {formatMetres(reel.remainingCm)} sur {formatMetres(reel.lengthCm)}</span>
                                                    <span className="flex">
                                                        <Button type="button" size="sm" variant="ghost" onClick={() => openReferenceModal(str, 'restock', reel)} className="text-xs">Corriger</Button>
                                                    {reel.remainingCm === reel.lengthCm && (
                                                        <Button type="button" size="sm" variant="ghost" disabled={cancellingReelId !== null} onClick={() => handleCancelPurchase(str, reel)} className="text-xs text-red-700 dark:text-red-300">
                                                            {cancellingReelId === reel.id ? 'Annulation…' : 'Annuler l’achat'}
                                                        </Button>
                                                    )}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                                {purchaseFeedback?.referenceId === str.id && (
                                    <p role={purchaseFeedback.error ? 'alert' : 'status'} className={`mt-2 text-xs ${purchaseFeedback.error ? 'text-red-700 dark:text-red-300' : 'text-muted'}`}>
                                        {purchaseFeedback.message}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    )
                })}
            </div>

            {filteredStrings.length === 0 && (
                <div role="status" className="court-lines border border-dashed border-line bg-surface px-4 py-14 text-center text-muted">
                    {initialStrings.length === 0 ? 'Aucune référence. Ajoutez votre premier cordage.' : 'Aucun cordage ne correspond à cette recherche.'}
                </div>
            )}

            {modal && createPortal((
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#171c19]/70 p-4 backdrop-blur-sm motion-enter"
                    onClick={() => setModal(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="stock-modal-title"
                        className="max-h-[90vh] w-full max-w-md overflow-auto border border-line bg-surface shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-line bg-ink p-4 text-white dark:bg-surface-strong">
                            <h2 id="stock-modal-title" className="font-display text-2xl font-bold uppercase">
                                {modal === 'restock' ? editingReel ? 'Corriger la bobine' : 'Ajouter une bobine' : editingString ? 'Modifier la référence' : 'Nouvelle référence'}
                            </h2>
                            <Button ref={closeButtonRef} aria-label="Fermer" variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setModal(null)}>
                                <X className="w-5 h-5" />
                            </Button>
                        </div>

                        {modal === 'restock' && editingString ? (
                            <form onSubmit={onFormSubmit(handleSubmit)} className="space-y-4 p-4">
                                <p className="text-sm font-semibold">{[editingString.brand, editingString.model, editingString.gauge].filter(Boolean).join(' ')}</p>
                                <ReelFields reel={editingReel} defaults={reelDefaults ?? { purchaseCents: Math.round((editingString.reelCost ?? 0) * 100) || null, lengthCm: 20_000 }} required />
                                {editingReel && <p className="text-xs text-muted">Le coût des poses déjà faites ne change pas.</p>}
                                {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
                                <div className="flex justify-end gap-2">
                                    <Button type="button" variant="outline" onClick={() => setModal(null)}>Annuler</Button>
                                    <Button type="submit" disabled={submitting}>Enregistrer la bobine</Button>
                                </div>
                            </form>
                        ) : (
                            <form onSubmit={onFormSubmit(handleSubmit)} className="p-4 space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <label htmlFor="string-brand" className="text-sm font-semibold text-ink dark:text-white">Marque</label>
                                        <Input id="string-brand" name="brand" maxLength={80} defaultValue={editingString?.brand} placeholder="ex: Babolat" required />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="string-model" className="text-sm font-semibold text-ink dark:text-white">Modèle</label>
                                        <Input id="string-model" name="model" maxLength={120} defaultValue={editingString?.model} placeholder="ex: RPM Blast" required />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <label htmlFor="string-gauge" className="text-sm font-semibold text-ink dark:text-white">Jauge</label>
                                        <Input id="string-gauge" name="gauge" maxLength={20} defaultValue={editingString?.gauge || ''} placeholder="ex: 1.25" />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="string-type" className="text-sm font-semibold text-ink dark:text-white">Type</label>
                                        <select
                                            id="string-type"
                                            name="type"
                                            defaultValue={editingString?.type || ''}
                                            className={inputStyles}
                                        >
                                            <option value="">Sélectionner...</option>
                                            {STRING_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                                        </select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="string-sport" className="text-sm font-semibold text-ink dark:text-white">Sport</label>
                                    <select id="string-sport" name="sport" defaultValue={editingString?.sport ?? ''} className={inputStyles}>
                                        <option value="">Tous les sports</option>
                                        {SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                                    </select>
                                    <p className="text-xs text-muted">Sert à estimer le nombre de poses restantes.</p>
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="string-price" className="text-sm font-semibold text-ink dark:text-white">Prix de vente du cordage par pose (€)</label>
                                    <Input id="string-price" name="price" type="number" min="0.01" max="10000" step="0.01" defaultValue={editingString?.price} placeholder="25.00" required />
                                </div>

                                {!editingString && (
                                    <fieldset className="space-y-3 border-t border-line pt-4">
                                        <legend className="float-left mb-3 w-full text-sm font-semibold text-ink dark:text-white">Première bobine (facultatif)</legend>
                                        <div className="clear-both"><ReelFields /></div>
                                    </fieldset>
                                )}
                                {error && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">{error}</div>}

                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        name="isInStock"
                                        id="isInStock"
                                        defaultChecked={editingString ? editingString.isInStock : true}
                                        className="h-4 w-4 accent-[var(--accent)]"
                                    />
                                    <label htmlFor="isInStock" className="text-sm font-semibold text-ink dark:text-white">Proposer ce cordage à la vente</label>
                                </div>

                                <label className="flex items-center gap-2 text-sm">
                                    <input type="checkbox" name="lowStockEmail" defaultChecked={editingString?.lowStockEmail} className="h-4 w-4 accent-[var(--accent)]" />
                                    M’avertir par e-mail sous {editingString?.lowStockPoses ?? lowStockPoses} poses restantes
                                </label>
                                <p className="text-xs text-muted">Ce seuil se règle dans <Link href="/settings#alertes-stock" className="font-semibold underline underline-offset-4">Paramètres</Link>.</p>
                                <div className="pt-4 flex justify-end gap-2">
                                    <Button type="button" variant="outline" onClick={() => setModal(null)}>Annuler</Button>
                                    <Button type="submit" disabled={submitting}>{submitting ? 'Enregistrement…' : 'Enregistrer'}</Button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            ), document.body)}
        </div>
    )
}

// La longueur restante reprend la longueur saisie tant qu'on ne la change pas.
function ReelFields({ reel, defaults, required = false }: {
    reel?: ReelRow | null
    defaults?: { purchaseCents: number | null; lengthCm: number }
    required?: boolean
}) {
    const [length, setLength] = useState(defaults ? String(defaults.lengthCm / 100) : '')
    const [remaining, setRemaining] = useState(reel ? String(reel.remainingCm / 100) : null)
    return (
        <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 space-y-1 text-sm"><span>Prix d’achat (€)</span><Input name="purchasePrice" inputMode="decimal" defaultValue={defaults?.purchaseCents ? defaults.purchaseCents / 100 : ''} required={required} /></label>
            <label className="space-y-1 text-sm"><span>Longueur (m)</span><Input name="length" inputMode="decimal" value={length} onChange={(event) => setLength(event.target.value)} required={required} /></label>
            <label className="space-y-1 text-sm"><span>Longueur restante (m)</span><Input name="remainingLength" inputMode="decimal" value={remaining ?? length} onChange={(event) => setRemaining(event.target.value)} required={required} /></label>
        </div>
    )
}
