'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/button'
import type { stringCustomers } from '@/lib/activity-stats'

// Un cordage ou une bobine des stats, avec les joueurs qui l'ont eu.
export type StrungString = { name: string; customers: ReturnType<typeof stringCustomers> }

// Nom cliquable ; le clic remonte à toute la ligne, qui ouvre la fenêtre.
export function StringName({ string, children }: { string: StrungString; children?: ReactNode }) {
    if (!string.customers.length) return <>{string.name}{children}</>
    return (
        <button type="button" aria-haspopup="dialog" className="text-left underline decoration-line decoration-2 underline-offset-4 hover:decoration-acid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid">
            {string.name}{children}
        </button>
    )
}

// Props d'une ligne qui ouvre la fenêtre ; rien à ouvrir pour un cordage jamais posé.
export function opensCustomers(string: StrungString, onOpen: (string: StrungString) => void) {
    return string.customers.length ? { onClick: () => onOpen(string), className: 'cursor-pointer hover:bg-acid/10' } : {}
}

export function StringCustomersDialog({ string, period, onClose }: { string: StrungString; period: string; onClose: () => void }) {
    const ref = useRef<HTMLDialogElement>(null)
    useEffect(() => ref.current?.showModal(), [])
    const volume = string.customers.reduce((sum, customer) => sum + customer.volume, 0)

    return (
        <dialog ref={ref} aria-labelledby="string-customers" onClose={onClose} onClick={(event) => event.target === ref.current && onClose()}
            className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-auto border border-line bg-surface text-foreground shadow-2xl backdrop:bg-[#171c19]/70 backdrop:backdrop-blur-sm">
            <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-ink p-4 text-white dark:bg-surface-strong">
                <h2 id="string-customers" className="font-display text-2xl font-bold uppercase leading-none">{string.name}</h2>
                <Button aria-label="Fermer" variant="ghost" size="icon" className="shrink-0 text-white hover:bg-white/10 hover:text-white" onClick={onClose}><X className="h-5 w-5" /></Button>
            </div>
            <p className="px-4 pt-4 text-sm text-muted">{string.customers.length} joueur{string.customers.length > 1 ? 's' : ''} · {volume} raquette{volume > 1 ? 's' : ''} · {period}</p>
            <ul className="divide-y divide-line py-2">{string.customers.map((customer) => <li key={customer.id}>
                <Link href={`/clients/${customer.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-acid/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acid">
                    <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{customer.name}</span>
                        <span className="block text-xs text-muted">Dernière le {new Date(customer.lastAt).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{customer.volume} raquette{customer.volume > 1 ? 's' : ''}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </Link>
            </li>)}</ul>
        </dialog>
    )
}
