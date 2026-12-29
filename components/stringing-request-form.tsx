'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PackageCheck, Send, UserRound } from 'lucide-react'
import { createStringingRequest } from '@/app/(atelier)/player/actions'
import { Button } from '@/components/button'
import { Card, CardContent } from '@/components/card'
import { Input } from '@/components/input'
import { SPORTS, calculateJobPrice, formatEuros } from '@/lib/domain'
import { cutsFor, type LengthsBySport } from '@/lib/string-lengths'
import { inputStyles } from '@/lib/styles'
import { cn, onFormSubmit } from '@/lib/utils'

type Stringer = {
    id: number
    name: string
    laborPrice: number
    strings: { id: number; brand: string; model: string; gauge: string | null; price: number; longestCm: number | null }[]
    lengths: LengthsBySport
    brands: string[]
    sport: string
    defaultTension: string | null
}

const labelStyle = 'mb-2 block text-xs font-bold uppercase tracking-wide text-muted'
const sourceStyle = 'flex min-h-16 items-center gap-3 border border-line bg-surface-strong px-4 py-3 text-sm transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-acid dark:peer-checked:border-foreground dark:peer-checked:bg-foreground dark:peer-checked:text-background'

export function StringingRequestForm({ stringers }: { stringers: Stringer[] }) {
    const router = useRouter()
    const [stringerId, setStringerId] = useState(stringers[0].id)
    const [stringSource, setStringSource] = useState<'shop' | 'player'>('player')
    const [stringId, setStringId] = useState('')
    const [sport, setSport] = useState(stringers[0].sport)
    const [hybrid, setHybrid] = useState(false)
    // "player" ou l'id d'un cordage de l'atelier.
    const [crossChoice, setCrossChoice] = useState('')
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)

    const stringer = stringers.find((candidate) => candidate.id === stringerId) ?? stringers[0]
    const cuts = cutsFor(stringer.lengths, sport, hybrid)
    const stringsFor = (cutCm: number) => stringer.strings.filter(({ longestCm }) => longestCm === null || longestCm >= cutCm)
    const strings = stringsFor(cuts.mainsCm)
    const crossStrings = stringsFor(cuts.crossesCm).filter(({ id }) => id.toString() !== stringId)
    const crossSource = crossChoice === 'player' ? 'player' : 'shop'
    const crossString = crossStrings.find((reference) => reference.id.toString() === crossChoice)
    const resetStrings = () => { setStringId(''); setCrossChoice('') }
    const selectedString = strings.find((reference) => reference.id.toString() === stringId)
    const estimate = calculateJobPrice({ laborPrice: stringer.laborPrice, stringPrice: selectedString?.price ?? null, stringSource, discount: 0,
        cross: hybrid ? { stringPrice: crossString?.price ?? null, stringSource: crossSource } : null,
    })

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setPending(true)
        try {
            const result = await createStringingRequest(formData)
            if (!result.ok) {
                setError(result.error)
                return
            }
            router.push('/player')
        } catch {
            setError('Envoi impossible. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <Card className="sport-panel">
            <CardContent className="p-5 sm:p-6">
                <form onSubmit={onFormSubmit(handleSubmit)} key={stringer.id} className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {stringers.length > 1 ? (
                        <div className="md:col-span-2">
                            <label htmlFor="request-stringer" className={labelStyle}>Cordeur</label>
                            <select id="request-stringer" name="stringerId" value={stringerId} onChange={(event) => { const id = Number(event.target.value); setStringerId(id); setSport(stringers.find((candidate) => candidate.id === id)?.sport ?? sport); resetStrings(); setStringSource('player') }} className={inputStyles}>
                                {stringers.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
                            </select>
                        </div>
                    ) : (
                        <input type="hidden" name="stringerId" value={stringer.id} />
                    )}

                    <fieldset className="md:col-span-2">
                        <legend className={labelStyle}>Cordage</legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <label className="cursor-pointer">
                                <input type="radio" name="stringSource" value="player" checked={stringSource === 'player'} onChange={() => { setStringSource('player'); setStringId('') }} className="peer sr-only" />
                                <span className={sourceStyle}>
                                    <UserRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                                    <span><strong className="block">J’ai mon cordage</strong><span className="text-xs opacity-70">Pose uniquement</span></span>
                                </span>
                            </label>
                            <label className={cn('cursor-pointer', strings.length === 0 && 'pointer-events-none opacity-50')}>
                                <input type="radio" name="stringSource" value="shop" checked={stringSource === 'shop'} disabled={strings.length === 0} onChange={() => setStringSource('shop')} className="peer sr-only" />
                                <span className={sourceStyle}>
                                    <PackageCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                                    <span><strong className="block">Cordage de l’atelier</strong><span className="text-xs opacity-70">{strings.length === 0 ? 'Aucun en stock' : 'Pose + prix du cordage'}</span></span>
                                </span>
                            </label>
                        </div>
                    </fieldset>

                    <div className="md:col-span-2">
                        {stringSource === 'shop' ? (
                            <>
                                <label htmlFor="request-string" className={labelStyle}>{hybrid ? 'Cordage des montants' : 'Cordage de l’atelier'}</label>
                                <select id="request-string" name="stringId" value={stringId} onChange={(event) => setStringId(event.target.value)} required className={inputStyles}>
                                    <option value="">Choisir…</option>
                                    {strings.map((reference) => (
                                        <option key={reference.id} value={reference.id}>
                                            {[reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ')} — {formatEuros(reference.price)}
                                        </option>
                                    ))}
                                </select>
                            </>
                        ) : (
                            <>
                                <label htmlFor="request-player-string" className={labelStyle}>{hybrid ? 'Votre cordage pour les montants' : 'Votre cordage'}</label>
                                <Input id="request-player-string" name="playerStringName" maxLength={120} placeholder="Marque / modèle (facultatif)" />
                            </>
                        )}
                    </div>

                    <div className="space-y-3 md:col-span-2">
                        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                            <input type="checkbox" name="hybrid" checked={hybrid} onChange={(event) => { setHybrid(event.target.checked); resetStrings() }} className="h-4 w-4 accent-ink dark:accent-white" />
                            Hybride : un autre cordage pour les travers
                        </label>
                        {hybrid && (
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                <div>
                                    <label htmlFor="request-cross-string" className={labelStyle}>Cordage des travers</label>
                                    <input type="hidden" name="crossStringSource" value={crossSource} />
                                    {crossSource === 'shop' && <input type="hidden" name="crossStringId" value={crossChoice} />}
                                    <select id="request-cross-string" value={crossChoice} onChange={(event) => setCrossChoice(event.target.value)} required className={inputStyles}>
                                        <option value="">Choisir…</option>
                                        <option value="player">J’ai mon cordage</option>
                                        {crossStrings.map((reference) => (
                                            <option key={reference.id} value={reference.id}>
                                                {[reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ')} — {formatEuros(reference.price)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {crossSource === 'player' && (
                                    <div>
                                        <label htmlFor="request-cross-player-string" className={labelStyle}>Votre cordage pour les travers</label>
                                        <Input id="request-cross-player-string" name="crossPlayerStringName" maxLength={120} placeholder="Marque / modèle (facultatif)" />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div>
                        <label htmlFor="request-sport" className={labelStyle}>Sport</label>
                        <select id="request-sport" name="sport" value={sport} onChange={(event) => { setSport(event.target.value); resetStrings() }} required className={inputStyles}>
                            {SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="request-tension" className={labelStyle}>Tension (kg)</label>
                        <Input id="request-tension" name="tension" defaultValue={stringer.defaultTension ?? ''} inputMode="decimal" placeholder="24 ou 24/23" required maxLength={12} />
                    </div>
                    <div>
                        <label htmlFor="request-brand" className={labelStyle}>Marque de la raquette</label>
                        <select id="request-brand" name="racketBrand" required defaultValue="" className={inputStyles}>
                            <option value="">Choisir…</option>
                            {stringer.brands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="request-model" className={labelStyle}>Modèle de la raquette</label>
                        <Input id="request-model" name="racketModel" maxLength={120} placeholder="Ex. Pure Aero" />
                    </div>
                    <div className="md:col-span-2">
                        <label htmlFor="request-message" className={labelStyle}>Message (facultatif)</label>
                        <textarea id="request-message" name="message" maxLength={500} rows={3} placeholder="Ex. pour samedi, je la dépose au club mardi" className={cn(inputStyles, 'h-auto')} />
                    </div>

                    <div className="space-y-3 md:col-span-2">
                        <p className="text-sm text-muted">Prix indicatif chez {stringer.name} : <strong className="text-ink tabular-nums dark:text-white">{formatEuros(estimate)}</strong></p>
                        {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                        <Button type="submit" disabled={pending} size="lg" className="w-full gap-2 sm:w-auto">
                            <Send className="h-4 w-4" aria-hidden="true" />
                            {pending ? 'Envoi…' : 'Envoyer la demande'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}
