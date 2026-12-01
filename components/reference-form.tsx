'use client'

import { useState } from 'react'
import { Button } from '@/components/button'
import { Input } from '@/components/input'
import { onFormSubmit } from '@/lib/utils'

type Result = { ok: boolean; error?: string }

export function ReferenceForm({ id, action, label, placeholder, submitLabel, successMessage }: {
    id: string
    action: (formData: FormData) => Promise<Result>
    label: string
    placeholder: string
    submitLabel: string
    successMessage: string
}) {
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [pending, setPending] = useState(false)

    const handleSubmit = async (formData: FormData, form: HTMLFormElement) => {
        setError('')
        setSuccess('')
        setPending(true)
        try {
            const result = await action(formData)
            if (result.ok) {
                form.reset()
                setSuccess(successMessage)
            } else setError(result.error ?? 'Envoi impossible.')
        } catch {
            setError('Envoi impossible. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <form onSubmit={onFormSubmit(handleSubmit)} className="space-y-2">
            <label htmlFor={id} className="block text-sm font-semibold text-ink dark:text-white">{label}</label>
            <div className="flex flex-col gap-2 sm:flex-row">
                <Input id={id} name="reference" placeholder={placeholder} autoComplete="off" required maxLength={60} />
                <Button type="submit" disabled={pending} className="shrink-0">{pending ? 'Envoi…' : submitLabel}</Button>
            </div>
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
            {success && <p role="status" className="text-sm text-ink dark:text-white">{success}</p>}
        </form>
    )
}
