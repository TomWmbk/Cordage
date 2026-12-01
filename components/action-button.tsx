'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/button'

type Result = { ok: boolean; error?: string }

export function ActionButton({ action, children, pendingLabel = '…', confirmMessage, variant = 'outline' }: {
    action: () => Promise<Result>
    children: ReactNode
    pendingLabel?: string
    confirmMessage?: string
    variant?: 'default' | 'outline' | 'ghost'
}) {
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')

    const run = async () => {
        if (confirmMessage && !confirm(confirmMessage)) return
        setPending(true)
        setError('')
        try {
            const result = await action()
            if (!result.ok) setError(result.error ?? 'Action impossible.')
        } catch {
            setError('Action impossible. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <span className="inline-flex flex-col gap-1">
            <Button type="button" size="sm" variant={variant} disabled={pending} onClick={run}>{pending ? pendingLabel : children}</Button>
            {error && <span role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</span>}
        </span>
    )
}
