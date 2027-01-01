import { Check, Euro, Hammer, CheckCircle2 } from 'lucide-react'
import type { JobStatusField } from '@/lib/domain'
import { cn } from '@/lib/utils'

// Les trois étapes d'une raquette, dans l'ordre de l'atelier. L'app Android suit le même ordre et les mêmes couleurs.
export const JOB_STEPS: { field: JobStatusField; label: string; on: string; off: string; icon: typeof Hammer; stroke: string; active: string; iconColor: string }[] = [
    { field: 'isDone', label: 'Fait', on: 'Marquer comme fait', off: 'Marquer comme non fait', icon: Hammer, stroke: 'stroke-acid', active: 'border-acid bg-acid/12 hover:border-acid hover:bg-acid/20', iconColor: 'text-acid' },
    { field: 'isReturned', label: 'Rendu', on: 'Marquer comme rendu', off: 'Marquer comme non rendu', icon: CheckCircle2, stroke: 'stroke-greenset', active: 'border-greenset bg-greenset/12 hover:border-greenset hover:bg-greenset/20', iconColor: 'text-greenset' },
    { field: 'isPaid', label: 'Payé', on: 'Marquer comme payé', off: 'Marquer comme non payé', icon: Euro, stroke: 'stroke-clay', active: 'border-clay bg-clay/12 hover:border-clay hover:bg-clay/20', iconColor: 'text-clay' },
]

// Un segment par étape, dans le sens des aiguilles d'une montre : fait, rendu, payé.
export function JobRing({ job, className }: { job: Record<JobStatusField, boolean>; className?: string }) {
    const complete = JOB_STEPS.every(({ field }) => job[field])
    return (
        <span aria-hidden="true" className={cn('relative grid h-12 w-12 place-items-center', className)}>
            <svg viewBox="0 0 48 48" className="h-full w-full fill-none" strokeWidth="6" strokeLinecap="round">
                {JOB_STEPS.map(({ field, stroke }, index) => (
                    <circle key={field} cx="24" cy="24" r="20" pathLength="360" strokeDasharray="88 272" transform={`rotate(${index * 120 - 74} 24 24)`}
                        className={cn('transition-[stroke] duration-300', job[field] ? stroke : 'stroke-line')} />
                ))}
            </svg>
            {complete && <Check className="absolute h-5 w-5 text-ink dark:text-white" />}
        </span>
    )
}
