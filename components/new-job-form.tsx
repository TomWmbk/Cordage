'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createJob, getCustomers, updateJob } from '@/app/actions'
import { Button } from '@/components/button'
import { Input } from '@/components/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { ChevronDown, Search, X, Crosshair, Plus, PackageCheck, UserRound, Pencil, Save } from 'lucide-react'
import { balanceLabel, parseCents, toCents } from '@/lib/customer-balance'
import { calculateJobPrice, customerDisplayName, formatEuros } from '@/lib/domain'
import { cutsFor, formatMetres, type LengthsBySport } from '@/lib/string-lengths'
import { cn, onFormSubmit } from '@/lib/utils'


type StringReference = {
    id: number
    brand: string
    model: string
    gauge: string | null
    price: number
    purchases: { remainingCm: number }[]
}

type CustomerSuggestion = {
    id: number
    firstName: string
    lastName: string | null
    phone: string | null
    sport: string
    defaultTension: string | null
    balanceCents: number
}

export type EditableJob = {
    id: number
    customerId: number
    firstName: string
    lastName: string | null
    sport: string
    racketBrand: string
    racketModel: string | null
    tension: string
    stringSource: 'shop' | 'player'
    stringId: number | null
    playerStringName: string | null
    cross: { stringSource: 'shop' | 'player'; stringId: number | null; playerStringName: string | null } | null
    discount: number
    price: number
    priceLocked: boolean
}

export function NewJobForm({
    stringReferences = [],
    lengths,
    laborPrice,
    editingJob,
    brands,
}: {
    stringReferences?: StringReference[]
    lengths: LengthsBySport
    laborPrice: number
    editingJob?: EditableJob
    brands: string[]
}) {
    const router = useRouter()
    const [firstName, setFirstName] = useState(editingJob?.firstName ?? '')
    const [lastName, setLastName] = useState(editingJob?.lastName ?? '')
    // Renseigné seulement quand le client est choisi dans la liste : toute saisie du nom l'efface.
    const [customerId, setCustomerId] = useState(editingJob?.customerId.toString() ?? '')
    const [suggestions, setSuggestions] = useState<CustomerSuggestion[]>([])
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [error, setError] = useState('')
    // Replié sur mobile pour laisser voir les raquettes en cours ; toujours ouvert sur ordinateur.
    const [open, setOpen] = useState(Boolean(editingJob))
    const [submitting, setSubmitting] = useState(false)

    // Form states
    const [sport, setSport] = useState(editingJob?.sport ?? '')
    const [racketBrand, setRacketBrand] = useState(editingJob?.racketBrand ?? '')
    const [racketModel, setRacketModel] = useState(editingJob?.racketModel ?? '')
    const [tension, setTension] = useState(editingJob?.tension ?? '')
    const [selectedStringId, setSelectedStringId] = useState(editingJob?.stringId?.toString() ?? '')
    const [stringSource, setStringSource] = useState<'shop' | 'player'>(editingJob?.stringSource ?? 'shop')
    const [hybrid, setHybrid] = useState(Boolean(editingJob?.cross))
    // "player" ou l'id d'une bobine de l'atelier.
    const [crossChoice, setCrossChoice] = useState(editingJob?.cross ? editingJob.cross.stringSource === 'player' ? 'player' : editingJob.cross.stringId?.toString() ?? '' : '')

    const [showDiscount, setShowDiscount] = useState(Boolean(editingJob?.discount))
    const [discountAmount, setDiscountAmount] = useState(editingJob?.discount ? editingJob.discount.toString() : '')

    const [balanceCents, setBalanceCents] = useState(0)
    const [applyCredit, setApplyCredit] = useState(false)
    const [received, setReceived] = useState('')

    const cardRef = useRef<HTMLDivElement>(null)
    const wrapperRef = useRef<HTMLDivElement>(null)
    const tensionInputRef = useRef<HTMLInputElement>(null)
    const canAddSecondTension = /^\d{1,2}([.,]\d)?$/.test(tension)
    const selectedString = stringReferences.find((reference) => reference.id.toString() === selectedStringId)
    const crossSource = crossChoice === 'player' ? 'player' : 'shop'
    const crossString = stringReferences.find((reference) => reference.id.toString() === crossChoice)
    const cuts = cutsFor(lengths, sport, hybrid)
    const standardPrice = calculateJobPrice({
        laborPrice,
        stringPrice: selectedString?.price ?? null,
        stringSource,
        discount: 0,
        cross: hybrid ? { stringPrice: crossString?.price ?? null, stringSource: crossSource } : null,
    })
    const parsedDiscount = Number(discountAmount)
    const appliedDiscount = showDiscount && Number.isFinite(parsedDiscount) ? Math.max(0, parsedDiscount) : 0
    const sameCross = editingJob && (editingJob.cross
        ? hybrid && editingJob.cross.stringSource === crossSource && (crossSource === 'player' || editingJob.cross.stringId === crossString?.id)
        : !hybrid)
    const sameString = editingJob && sameCross && editingJob.stringSource === stringSource && (stringSource === 'player' || editingJob.stringId === selectedString?.id)
    const quote = sameString ? editingJob.price + editingJob.discount : standardPrice
    const finalPrice = editingJob?.priceLocked ? editingJob.price : Math.max(0, toCents(quote - appliedDiscount) / 100)
    const hasQuote = (stringSource === 'player' || selectedString !== undefined) && (!hybrid || crossChoice === 'player' || crossString !== undefined)
    const canApplyCredit = !editingJob && hasQuote && balanceCents > 0 && finalPrice > 0
    const creditUsed = applyCredit && canApplyCredit ? Math.min(balanceCents, toCents(finalPrice)) : 0
    const stillDue = toCents(finalPrice) - creditUsed - (parseCents(received) ?? 0)
    const isDirty = Boolean(firstName || lastName || sport || racketBrand || racketModel || tension || selectedStringId || stringSource !== 'shop' || hybrid || showDiscount)

    useEffect(() => {
        if (editingJob) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, [editingJob])

    useEffect(() => {
        const fetchSuggestions = async () => {
            if (firstName.length < 1) {
                setSuggestions([])
                return
            }
            try {
                const results = await getCustomers(firstName)
                setSuggestions(results)
            } catch {
                setSuggestions([])
            }
        }

        const timeoutId = setTimeout(fetchSuggestions, 300)
        return () => clearTimeout(timeoutId)
    }, [firstName])

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setShowSuggestions(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [wrapperRef])

    const selectCustomer = (customer: CustomerSuggestion) => {
        setFirstName(customer.firstName)
        setLastName(customer.lastName ?? '')
        setCustomerId(customer.id.toString())
        setBalanceCents(customer.balanceCents)
        setApplyCredit(false)
        setSport(customer.sport)
        setTension(customer.defaultTension || '')
        setShowSuggestions(false)
    }

    const handleStringChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const stringId = e.target.value
        setSelectedStringId(stringId)
    }

    const resetForm = (form: HTMLFormElement | null) => {
        form?.reset()
        setFirstName('')
        setLastName('')
        setCustomerId('')
        setSport('')
        setRacketBrand('')
        setRacketModel('')
        setTension('')
        setSelectedStringId('')
        setStringSource('shop')
        setHybrid(false)
        setCrossChoice('')
        setShowDiscount(false)
        setDiscountAmount('')
        setBalanceCents(0)
        setApplyCredit(false)
        setReceived('')
        setError('')
    }

    const handleCancel = (form: HTMLFormElement | null) => {
        if (editingJob) router.replace('/dashboard', { scroll: false })
        else {
            resetForm(form)
            setOpen(false)
        }
    }

    const handleSubmit = async (formData: FormData, form: HTMLFormElement) => {
        setError('')
        setSubmitting(true)

        try {
            const result = editingJob
                ? await updateJob(editingJob.id, formData)
                : await createJob(formData)
            if (!result.ok) {
                setError(result.error)
                return
            }
            if (editingJob) router.replace('/dashboard', { scroll: false })
            else {
                resetForm(form)
                setOpen(false)
            }
        } catch {
            setError('Impossible d’enregistrer ce cordage. Réessayez.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Card ref={cardRef} className="sport-panel mb-8 scroll-mt-24">
            <CardHeader className="relative border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center justify-between gap-3 font-display text-2xl font-bold uppercase tracking-tight">
                    {editingJob ? (
                        <span className="flex items-center gap-2"><Pencil className="h-5 w-5 text-acid-soft" /> Modifier la pose</span>
                    ) : (
                        <span className="flex items-center gap-2"><Crosshair className="h-5 w-5 text-acid-soft" /> Nouvelle pose</span>
                    )}
                    <span className="hidden text-xs font-semibold tracking-[.16em] text-stone-400 sm:inline">{editingJob ? customerDisplayName(editingJob) : 'Entrée atelier'}</span>
                    {!editingJob && <ChevronDown aria-hidden="true" className={cn('h-6 w-6 transition-transform md:hidden', open && 'rotate-180')} />}
                </CardTitle>
                {!editingJob && (
                    <button type="button" aria-expanded={open} aria-controls="new-job-form" aria-label={open ? 'Replier le formulaire' : 'Ajouter une nouvelle pose'} onClick={() => setOpen(!open)}
                        className="absolute inset-0 m-0! focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acid md:hidden" />
                )}
            </CardHeader>
            <CardContent id="new-job-form" className={cn('p-5 sm:p-6', !open && 'max-md:hidden')}>
                <form onSubmit={onFormSubmit(handleSubmit)} className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">

                    <fieldset className="md:col-span-12">
                        <legend className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Provenance du cordage</legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <label className="cursor-pointer">
                                <input
                                    type="radio"
                                    name="stringSource"
                                    value="shop"
                                    checked={stringSource === 'shop'}
                                    onChange={() => {
                                        setStringSource('shop')
                                        setShowDiscount(false)
                                        setDiscountAmount('')
                                    }}
                                    className="peer sr-only"
                                />
                                <span className="flex min-h-16 items-center gap-3 border border-line bg-surface-strong px-4 py-3 text-sm transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-acid dark:peer-checked:border-foreground dark:peer-checked:bg-foreground dark:peer-checked:text-background">
                                    <PackageCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                                    <span><strong className="block">Bobine de l’atelier</strong><span className="text-xs opacity-70">Pose + prix du cordage</span></span>
                                </span>
                            </label>
                            <label className="cursor-pointer">
                                <input
                                    type="radio"
                                    name="stringSource"
                                    value="player"
                                    checked={stringSource === 'player'}
                                    onChange={() => {
                                        setStringSource('player')
                                        setSelectedStringId('')
                                        setShowDiscount(false)
                                        setDiscountAmount('')
                                    }}
                                    className="peer sr-only"
                                />
                                <span className="flex min-h-16 items-center gap-3 border border-line bg-surface-strong px-4 py-3 text-sm transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-acid dark:peer-checked:border-foreground dark:peer-checked:bg-foreground dark:peer-checked:text-background">
                                    <UserRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                                    <span><strong className="block">Bobine du joueur</strong><span className="text-xs opacity-70">Pose uniquement</span></span>
                                </span>
                            </label>
                        </div>
                    </fieldset>

                    {/* Name Input with Autocomplete */}
                    <div className="md:col-span-3 relative" ref={wrapperRef}>
                        <input type="hidden" name="customerId" value={customerId} />
                        <label htmlFor="job-first-name" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Prénom</label>
                        <div className="relative">
                            <Input
                                name="firstName"
                                id="job-first-name"
                                placeholder="Prénom..."
                                value={firstName}
                                onChange={(e) => {
                                    setFirstName(e.target.value)
                                    setCustomerId('')
                                    setBalanceCents(0)
                                    setApplyCredit(false)
                                    setShowSuggestions(true)
                                }}
                                autoComplete="off"
                                className="pl-9"
                                required
                            />
                            <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted" />
                        </div>

                        {showSuggestions && suggestions.length > 0 && (
                            <div role="listbox" aria-label="Clients suggérés" className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-sm border border-line bg-surface-strong shadow-xl">
                                {suggestions.map((c) => (
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected="false"
                                        key={c.id}
                                        className="block w-full cursor-pointer px-4 py-2 text-left text-sm text-ink hover:bg-acid/20 dark:text-white"
                                        onClick={() => selectCustomer(c)}
                                    >
                                        <span className="font-medium">{customerDisplayName(c)}</span>
                                        <span className="ml-2 text-xs text-muted">({[c.sport, c.phone].filter(Boolean).join(' · ')})</span>
                                        {c.balanceCents !== 0 && <span className="ml-2 text-xs font-bold">{balanceLabel(c.balanceCents)}</span>}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="md:col-span-2">
                        <label htmlFor="job-last-name" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Nom</label>
                        <Input
                            id="job-last-name"
                            name="lastName"
                            maxLength={80}
                            value={lastName}
                            onChange={(e) => {
                                setLastName(e.target.value)
                                setCustomerId('')
                                setBalanceCents(0)
                                setApplyCredit(false)
                            }}
                            autoComplete="off"
                            placeholder="Facultatif"
                        />
                    </div>

                    {/* Sport */}
                    <div className="md:col-span-2">
                        <label htmlFor="job-sport" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Sport</label>
                        <select
                            name="sport"
                            id="job-sport"
                            value={sport}
                            onChange={(e) => setSport(e.target.value)}
                            required
                            className="flex h-11 w-full rounded-sm border border-line bg-surface-strong px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:text-white"
                        >
                            <option value="" disabled>Choisir...</option>
                            <option value="Tennis">Tennis</option>
                            <option value="Badminton">Badminton</option>
                            <option value="Squash">Squash</option>
                        </select>
                    </div>

                    {/* Racket brand */}
                    <div className="md:col-span-2">
                        <label htmlFor="job-racket-brand" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Marque de la raquette</label>
                        <select name="racketBrand" id="job-racket-brand" value={racketBrand} onChange={e => setRacketBrand(e.target.value)} required className="h-11 w-full border border-line bg-surface-strong px-3 text-sm">
                            <option value="">Choisir…</option>
                            {racketBrand && !brands.includes(racketBrand) && <option value={racketBrand}>{racketBrand}</option>}
                            {brands.map(brand => <option key={brand} value={brand}>{brand}</option>)}
                        </select>
                    </div>
                    <div className="md:col-span-3">
                        <label htmlFor="job-racket-model" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Modèle de la raquette</label>
                        <Input id="job-racket-model" name="racketModel" maxLength={120} value={racketModel} onChange={e => setRacketModel(e.target.value)} placeholder="Ex. Astrox 88D" />
                    </div>

                    {/* String Selection */}
                    <div className="md:col-span-7">
                        {stringSource === 'shop' ? (
                            <>
                                <label htmlFor="job-string" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">{hybrid ? 'Cordage montants' : 'Cordage atelier'}</label>
                                <select
                                    name="stringId"
                                    id="job-string"
                                    value={selectedStringId}
                                    onChange={handleStringChange}
                                    required
                                    className="flex h-11 w-full rounded-sm border border-line bg-surface-strong px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:text-white"
                                >
                                    <option value="">Sélectionner...</option>
                                    {stringReferences.map((str) => (
                                        <StringOption key={str.id} reference={str} cutCm={cuts.mainsCm} current={str.id === editingJob?.stringId} />
                                    ))}
                                </select>
                            </>
                        ) : (
                            <>
                                <label htmlFor="player-string-name" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">{hybrid ? 'Cordage montants (joueur)' : 'Cordage du joueur'}</label>
                                <Input
                                    name="playerStringName"
                                    id="player-string-name"
                                    maxLength={120}
                                    defaultValue={editingJob?.playerStringName ?? ''}
                                    placeholder="Marque / modèle (facultatif)"
                                />
                            </>
                        )}
                    </div>

                    {/* Tension */}
                    <div className="md:col-span-2">
                        <label
                            htmlFor="job-tension"
                            className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted"
                        >
                            Tension
                        </label>

                        <div className="relative">
                            <Input
                                ref={tensionInputRef}
                                name="tension"
                                id="job-tension"
                                type="text"
                                inputMode="decimal"
                                placeholder="23 ou 23/24"
                                value={tension}
                                onChange={(e) => {
                                    const value = e.target.value

                                    if (/^\d{0,2}([.,]\d?)?(\/\d{0,2}([.,]\d?)?)?$/.test(value)) {
                                        setTension(value)
                                    }
                                }}
                                pattern="\d{1,2}([.,]\d+)?(\/\d{1,2}([.,]\d+)?)?"
                                className={`${canAddSecondTension ? 'pr-14' : ''} font-display text-lg font-semibold tabular-nums`}
                                required
                            />
                            {canAddSecondTension && (
                                <button
                                    type="button"
                                    aria-label="Ajouter une seconde tension"
                                    // Garde le focus sur l'input pour ne pas fermer le clavier mobile
                                    onPointerDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        setTension((value) => value.includes('/') ? value : `${value}/`)
                                        tensionInputRef.current?.focus()
                                    }}
                                    className="absolute inset-y-1 right-1 flex w-11 touch-manipulation items-center justify-center rounded-sm border border-line bg-surface font-display text-xl font-bold text-ink transition-colors hover:border-ink active:bg-acid active:text-acid-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:text-white dark:hover:border-acid"
                                >
                                    /
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Price & Credit */}
                    <div className="md:col-span-3">
                        <label htmlFor="job-price" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Total calculé</label>
                        <div className="flex items-center gap-2">
                            <div className="relative w-32">
                                <Input
                                    id="job-price"
                                    type="number"
                                    value={finalPrice.toFixed(2)}
                                    readOnly
                                    className="pr-6 font-display text-lg font-semibold tabular-nums"
                                />
                                <span className="absolute right-2 top-3 text-sm text-muted">€</span>
                            </div>

                            {editingJob?.priceLocked ? null : showDiscount ? (
                                <div className="flex items-center gap-1 animate-in slide-in-from-left-2 duration-200">
                                    <div className="relative w-24">
                                        <Input
                                            name="discount"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max={quote}
                                            aria-label="Montant de la remise"
                                            placeholder="Remise"
                                            value={discountAmount}
                                            onChange={(e) => setDiscountAmount(e.target.value)}
                                            className="pr-6 text-sm"
                                        />
                                        <span className="absolute right-2 top-3 text-sm text-muted">€</span>
                                    </div>

                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                            setShowDiscount(false)
                                            setDiscountAmount('')
                                        }}
                                        className="h-8 w-8 text-muted hover:text-ink dark:hover:text-white"
                                        aria-label="Supprimer la remise"
                                    >
                                        <X className="h-3 w-3" />
                                    </Button>
                                </div>
                            ) : (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setShowDiscount(true)}
                                    className="h-11 px-3 text-sm font-semibold text-muted hover:text-ink dark:hover:text-acid"
                                    title="Ajouter une remise"
                                >
                                    Remise
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="md:col-span-12">
                        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                            <input type="checkbox" name="hybrid" checked={hybrid} onChange={(event) => setHybrid(event.target.checked)} className="h-4 w-4 accent-ink dark:accent-white" />
                            Hybride : un autre cordage pour les travers
                        </label>
                        {hybrid && (
                            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="job-cross-string" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Cordage travers</label>
                                    <input type="hidden" name="crossStringSource" value={crossSource} />
                                    {crossSource === 'shop' && <input type="hidden" name="crossStringId" value={crossChoice} />}
                                    <select
                                        id="job-cross-string"
                                        value={crossChoice}
                                        onChange={(event) => setCrossChoice(event.target.value)}
                                        required
                                        className="flex h-11 w-full rounded-sm border border-line bg-surface-strong px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:text-white"
                                    >
                                        <option value="">Sélectionner...</option>
                                        {stringReferences.filter((str) => stringSource !== 'shop' || str.id.toString() !== selectedStringId).map((str) => (
                                            <StringOption key={str.id} reference={str} cutCm={cuts.crossesCm} current={str.id === editingJob?.cross?.stringId} />
                                        ))}
                                        <option value="player">Bobine du joueur</option>
                                    </select>
                                </div>
                                {crossSource === 'player' && (
                                    <div>
                                        <label htmlFor="job-cross-player-string" className="mb-2 block text-xs font-bold uppercase tracking-wide text-muted">Cordage travers (joueur)</label>
                                        <Input id="job-cross-player-string" name="crossPlayerStringName" maxLength={120} defaultValue={editingJob?.cross?.playerStringName ?? ''} placeholder="Marque / modèle (facultatif)" />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {sport && (stringSource === 'shop' || (hybrid && crossSource === 'shop')) && (
                        <p className="text-xs text-muted md:col-span-12">
                            Retiré du stock une fois la raquette faite : {[
                                stringSource === 'shop' ? `${formatMetres(cuts.mainsCm)}${hybrid ? ' en montants' : ''}` : null,
                                hybrid && crossSource === 'shop' ? `${formatMetres(cuts.crossesCm)} en travers` : null,
                            ].filter(Boolean).join(' et ')}.
                        </p>
                    )}

                    {!editingJob && (
                        <div className="space-y-2 border-t border-line pt-3 md:col-span-12">
                            {customerId && <p className="text-sm font-semibold" role="status">{balanceLabel(balanceCents)}</p>}
                            {canApplyCredit && (
                                <label className="flex items-center gap-2 text-sm font-semibold">
                                    <input type="checkbox" name="applyCredit" checked={applyCredit} onChange={(event) => setApplyCredit(event.target.checked)} />
                                    Appliquer le crédit ({formatEuros(Math.min(balanceCents, toCents(finalPrice)) / 100)})
                                </label>
                            )}
                            <label className="block max-w-56 space-y-1 text-sm">
                                <span>Montant reçu (€)</span>
                                <Input name="received" inputMode="decimal" placeholder="Facultatif" value={received} onChange={(event) => setReceived(event.target.value)} />
                            </label>
                            {hasQuote && (
                                <p className="text-sm text-muted" aria-live="polite">
                                    {stillDue < 0 ? `Trop-perçu ajouté au solde : ${formatEuros(-stillDue / 100)}` : `Reste à régler : ${formatEuros(stillDue / 100)}`}
                                </p>
                            )}
                        </div>
                    )}

                    {error && (
                        <div role="alert" className="md:col-span-12 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    {/* Submit */}
                    <div className="md:col-span-12 mt-2 flex flex-col-reverse gap-3 sm:flex-row">
                        {(isDirty || editingJob) && (
                            <Button type="button" variant="outline" size="lg" onClick={(event) => handleCancel(event.currentTarget.form)} disabled={submitting} className="gap-2 sm:w-48">
                                <X className="h-4 w-4" />
                                Annuler
                            </Button>
                        )}
                        <Button type="submit" disabled={submitting} size="lg" className="gap-2 sm:flex-1">
                            {editingJob ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                            {submitting
                                ? 'Enregistrement…'
                                : editingJob ? 'Enregistrer les modifications' : 'Ajouter au plan de travail'}
                        </Button>
                    </div>

                </form>
            </CardContent>
        </Card>
    )
}

// Une bobine trop courte pour la coupe reste visible mais n'est pas proposée.
function StringOption({ reference, cutCm, current }: { reference: StringReference; cutCm: number; current: boolean }) {
    const { id, brand, model, gauge, purchases } = reference
    const tracked = purchases.length > 0
    const longest = Math.max(0, ...purchases.map(({ remainingCm }) => remainingCm))
    const tooShort = tracked && longest < cutCm && !current
    return (
        <option value={id} disabled={tooShort}>
            {[brand, model, gauge].filter(Boolean).join(' ')}{tracked ? ` · ${formatMetres(longest)}${tooShort ? ', trop court' : ''}` : ''}
        </option>
    )
}
