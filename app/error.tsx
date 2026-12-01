'use client'

import { useEffect } from 'react'
import { RotateCcw } from 'lucide-react'
import { BrandLockup } from '@/components/brand-mark'

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
    useEffect(() => {
        console.error(error)
    }, [error])

    return (
        <main className="court-lines flex min-h-dvh items-center justify-center bg-canvas px-5 text-ink dark:text-white">
            <div className="motion-enter w-full max-w-2xl border border-line bg-surface p-8 sm:p-12">
                <BrandLockup />
                <p className="eyebrow mt-16">Incident atelier</p>
                <h1 className="mt-2 font-display text-5xl font-bold uppercase leading-none">Cette page n’a pas pu s’afficher.</h1>
                <p className="mt-4 text-sm text-muted">Vos données ne sont pas perdues. Réessayez dans un instant.</p>
                <button type="button" onClick={() => retry()} className="mt-8 inline-flex items-center gap-2 border-b-2 border-acid pb-1 text-sm font-bold">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Réessayer
                </button>
            </div>
        </main>
    )
}
