'use client'

import { useState } from 'react'
import { Ruler, Save } from 'lucide-react'
import { updateStringingLengths } from '@/app/(atelier)/settings/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { Input } from '@/components/input'
import { SPORTS } from '@/lib/domain'
import type { LengthsBySport } from '@/lib/string-lengths'
import { onFormSubmit } from '@/lib/utils'

const PARTS = [['full', 'fullCm', 'Pose simple'], ['mains', 'mainsCm', 'Montants'], ['crosses', 'crossesCm', 'Travers']] as const

export function StringingLengthsForm({ lengths }: { lengths: LengthsBySport }) {
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSuccess('')
        setSubmitting(true)
        try {
            const result = await updateStringingLengths(formData)
            if (result.ok) setSuccess('Longueurs enregistrées.')
            else setError(result.error)
        } catch {
            setError('Impossible d’enregistrer les longueurs. Réessayez.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Card className="sport-panel">
            <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                    <Ruler className="h-5 w-5 text-acid-soft" aria-hidden="true" />
                    Longueurs de cordage
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 p-5 sm:p-6">
                <p className="text-sm leading-6 text-muted">
                    Mètres retirés de la bobine à chaque raquette faite. En hybride, les montants et les travers sont retirés chacun de leur bobine.
                </p>
                <form onSubmit={onFormSubmit(handleSubmit)} className="space-y-4">
                    {SPORTS.map((sport) => (
                        <fieldset key={sport}>
                            <legend className="mb-2 text-sm font-semibold text-ink dark:text-white">{sport}</legend>
                            <div className="grid grid-cols-3 gap-3">
                                {PARTS.map(([part, key, label]) => (
                                    <label key={part} className="space-y-1 text-xs text-muted">
                                        {label} (m)
                                        <Input name={`${sport}_${part}`} inputMode="decimal" defaultValue={String(lengths[sport][key] / 100).replace('.', ',')} required className="tabular-nums" />
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    ))}
                    {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                    {success && <p role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white">{success}</p>}
                    <Button type="submit" disabled={submitting} className="w-full gap-2 sm:w-auto">
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {submitting ? 'Enregistrement…' : 'Enregistrer les longueurs'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}
