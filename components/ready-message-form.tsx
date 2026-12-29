'use client'

import { useRef, useState } from 'react'
import { MessageCircle, Save } from 'lucide-react'
import { updateReadyMessage } from '@/app/(atelier)/settings/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { DEFAULT_READY_MESSAGE, PAID_SENTENCE, READY_FIELDS, READY_SAMPLE, renderReadyMessage } from '@/lib/ready-message'
import { inputStyles } from '@/lib/styles'
import { cn, onFormSubmit } from '@/lib/utils'

export function ReadyMessageForm({ template, atelierName }: { template: string | null; atelierName: string }) {
    const [text, setText] = useState(template ?? DEFAULT_READY_MESSAGE)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const textareaRef = useRef<HTMLTextAreaElement>(null)

    const change = (value: string) => {
        setText(value)
        setError('')
        setSuccess('')
    }

    const insert = (field: string) => {
        const area = textareaRef.current
        const [start, end] = area ? [area.selectionStart, area.selectionEnd] : [text.length, text.length]
        change(`${text.slice(0, start)}{${field}}${text.slice(end)}`)
        requestAnimationFrame(() => {
            area?.focus()
            area?.setSelectionRange(start + field.length + 2, start + field.length + 2)
        })
    }

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSuccess('')
        setSubmitting(true)
        try {
            const result = await updateReadyMessage(formData)
            if (!result.ok) return setError(result.error)
            if (!text.trim()) setText(DEFAULT_READY_MESSAGE)
            setSuccess('Message enregistré.')
        } catch {
            setError('Impossible d’enregistrer le message. Réessayez.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Card className="sport-panel lg:col-span-2">
            <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                    <MessageCircle className="h-5 w-5 text-acid-soft" aria-hidden="true" />
                    Message « raquette prête »
                </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
                <form onSubmit={onFormSubmit(handleSubmit)} className="grid gap-6 lg:grid-cols-2">
                    <div className="space-y-3">
                        <label htmlFor="ready-message" className="block text-sm font-semibold text-ink dark:text-white">Votre texte, pour WhatsApp et l’e-mail</label>
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Ajouter une information">
                            {READY_FIELDS.map((field) => (
                                <button key={field} type="button" onClick={() => insert(field)} className="min-h-10 border border-line bg-surface-strong px-3 text-sm font-semibold hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:hover:border-acid">{`{${field}}`}</button>
                            ))}
                        </div>
                        <textarea ref={textareaRef} id="ready-message" name="readyMessage" rows={12} maxLength={1000} value={text} onChange={(event) => change(event.target.value)} className={cn(inputStyles, 'h-auto leading-6')} />
                        {text !== DEFAULT_READY_MESSAGE && <button type="button" onClick={() => change(DEFAULT_READY_MESSAGE)} className="min-h-10 text-sm font-semibold underline underline-offset-4">Remettre le texte de départ</button>}
                    </div>
                    <div className="space-y-3">
                        <p className="text-sm font-semibold text-ink dark:text-white">Ce que recevra Léa</p>
                        <p className="whitespace-pre-line break-words rounded-md bg-ink/5 p-4 text-sm leading-6 dark:bg-white/5" aria-live="polite">{renderReadyMessage(text, { ...READY_SAMPLE, atelierName })}</p>
                        <p className="text-xs leading-5 text-muted">Si la raquette est déjà payée, la phrase avec {'{montant}'} devient « {PAID_SENTENCE} »</p>
                    </div>
                    <div className="space-y-3 lg:col-span-2">
                        {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                        {success && <p role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white">{success}</p>}
                        <Button type="submit" disabled={submitting} className="w-full gap-2 sm:w-auto">
                            <Save className="h-4 w-4" aria-hidden="true" />
                            {submitting ? 'Enregistrement…' : 'Enregistrer le message'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}
