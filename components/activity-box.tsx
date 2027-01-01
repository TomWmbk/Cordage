'use client'

import { ChevronDown } from 'lucide-react'
import { JOB_STATES, JOB_STATE_LABELS, ROLLING_PERIODS, activityStats, type JobFilter, type JobState, type Period } from '@/lib/activity-stats'
import { SPORTS, formatEuros } from '@/lib/domain'
import { cn } from '@/lib/utils'

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid'
// Même repère que la navigation : du texte, souligné quand il est choisi.
export const tab = (selected: boolean) => cn(
    'min-h-11 whitespace-nowrap text-sm font-semibold transition-[color,box-shadow]', focusRing,
    selected ? 'text-ink shadow-[inset_0_-2px_0_var(--accent)] dark:text-white' : 'text-muted hover:text-ink dark:hover:text-white',
)

const STATE_DOTS: Record<JobState, string> = {
    'todo': 'bg-surface inset-ring-clay',
    'ready-unpaid': 'bg-surface inset-ring-acid',
    'ready-paid': 'bg-acid inset-ring-acid',
    'returned-unpaid': 'bg-greenset inset-ring-greenset',
    'closed': 'bg-foreground inset-ring-foreground',
}

function Figure({ label, value, detail, alert }: { label: string; value: string; detail: string; alert?: boolean }) {
    return (
        <div>
            <dt className="flex min-h-8 items-end text-xs font-semibold text-stone-400 sm:min-h-0">{label}</dt>
            <dd className={cn('mt-1.5 font-display text-2xl font-bold leading-none sm:text-4xl', alert && 'text-red-300')}>{value}</dd>
            <dd className="mt-2 text-xs text-stone-400">{detail}</dd>
        </div>
    )
}

export function PeriodTabs({ period: selected, onChange, years }: { period: Period; onChange: (period: Period) => void; years: number[] }) {
    const byYear = typeof selected === 'number'
    return (
        <div role="group" aria-label="Période" className="flex gap-5">
            {[...ROLLING_PERIODS.map(([key, label]) => [key, label] as const), ['all', 'Tout'] as const].map(([period, label]) => (
                <button key={period} type="button" aria-pressed={selected === period} onClick={() => onChange(period)} className={tab(selected === period)}>{label}</button>
            ))}
            <span className={cn('relative flex items-center', tab(byYear))}>
                <select aria-label="Année" value={byYear ? selected : ''} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : 'all')}
                    className={cn('h-full cursor-pointer appearance-none bg-transparent pr-5', focusRing)}>
                    <option value="">Année</option>
                    {years.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 h-4 w-4" aria-hidden="true" />
            </span>
        </div>
    )
}

// Le même encadré sur le dashboard et dans les stats : mêmes filtres, mêmes règles, mêmes chiffres.
export function ActivityBox({ stats, filter, onChange, years }: {
    stats: ReturnType<typeof activityStats>
    filter: JobFilter
    onChange: (filter: JobFilter) => void
    years: number[]
}) {
    const state = filter.state ?? null
    const returned = stats.states['returned-unpaid']
    const unpaidDetail = stats.unpaid ? `${stats.unpaid} non payée${stats.unpaid > 1 ? 's' : ''}${returned ? `, dont ${returned} rendue${returned > 1 ? 's' : ''}` : ''}` : 'Tout est réglé'

    return (
        <section aria-label="Activité">
            <div className="mb-3 flex flex-col sm:flex-row sm:gap-10">
                <PeriodTabs period={filter.period} onChange={(period) => onChange({ ...filter, period })} years={years} />
                <div role="group" aria-label="Sport" className="flex gap-5">
                    {[[null, 'Tous les sports'] as const, ...SPORTS.map((sport) => [sport, sport] as const)].map(([sport, label]) => (
                        <button key={label} type="button" aria-pressed={(filter.sport ?? null) === sport} onClick={() => onChange({ ...filter, sport })} className={tab((filter.sport ?? null) === sport)}>{label}</button>
                    ))}
                </div>
            </div>

            <div className="sport-panel rounded-md">
                <dl className="grid grid-cols-[1.35fr_1fr_1fr] gap-x-4 gap-y-7 bg-ink px-5 py-6 text-white sm:px-7 lg:grid-cols-[1.7fr_1fr_1fr_1fr] lg:items-end lg:py-8 dark:bg-surface-strong">
                    <div className="col-span-3 lg:col-span-1">
                        <dt className="text-sm font-semibold text-stone-300">Bénéfice</dt>
                        <dd className="mt-1 font-display text-6xl font-bold leading-none sm:text-7xl">{formatEuros(stats.margin)}</dd>
                        <dd className="mt-3 text-xs text-stone-400">
                            Encaissé moins {formatEuros(stats.costs)} de cordage{stats.unknown > 0 && ` · ${stats.unknown} coût${stats.unknown > 1 ? 's' : ''} inconnu${stats.unknown > 1 ? 's' : ''}`}
                        </dd>
                    </div>
                    <Figure label="Encaissé" value={formatEuros(stats.revenue)} detail={`sur ${formatEuros(stats.revenue + stats.debt)}`} />
                    <Figure label="Raquettes faites" value={String(stats.volume)} detail={`sur ${stats.total}`} />
                    <Figure label="À encaisser" value={formatEuros(stats.debt ? -stats.debt : 0)} detail={stats.debt === stats.totalDebt ? unpaidDetail : `Avec ces filtres · ${formatEuros(-stats.totalDebt)} en tout`} alert={stats.debt > 0} />
                </dl>

                <div role="group" aria-label="État des raquettes" className="px-5 pb-5 pt-2 sm:px-7">
                    <div className="flex gap-5">
                        {([[null, 'Toutes', stats.states.todo + stats.states.done], ['done', 'Raquettes faites', stats.states.done]] as const).map(([key, label, count]) => (
                            <button key={label} type="button" aria-pressed={state === key} onClick={() => onChange({ ...filter, state: key })} className={tab(state === key)}>{label} <span className="tabular-nums">{count}</span></button>
                        ))}
                    </div>
                    {/* Le parcours d'une raquette, de l'arrivée au règlement. */}
                    <ol className="mt-3 sm:grid sm:grid-cols-5">
                        {JOB_STATES.map((key, index) => {
                            const selected = state === key
                            const dimmed = state !== null && !selected && !(state === 'done' && key !== 'todo')
                            return (
                                <li key={key} className="relative">
                                    {index < JOB_STATES.length - 1 && <span aria-hidden="true" className="absolute left-[7px] top-1/2 h-full w-0.5 bg-line sm:left-0 sm:top-[13px] sm:h-0.5 sm:w-full" />}
                                    <button type="button" aria-pressed={selected} onClick={() => onChange({ ...filter, state: selected ? null : key })}
                                        className={cn('group relative flex min-h-11 w-full items-center gap-3 text-left transition-opacity sm:flex-col sm:items-start sm:gap-2 sm:pb-2 sm:pr-3 sm:pt-1.5', focusRing, dimmed && 'opacity-60 hover:opacity-100')}>
                                        <span aria-hidden="true" className={cn('h-4 w-4 shrink-0 rounded-full inset-ring-3 ring-4 ring-surface', STATE_DOTS[key])} />
                                        <span className={cn('order-3 ml-auto font-display text-2xl font-bold leading-none sm:order-2 sm:ml-0 sm:text-3xl', stats.states[key] === 0 && 'text-muted')}>{stats.states[key]}</span>
                                        <span className={cn('order-2 text-sm underline-offset-4 group-hover:underline sm:order-3', selected ? 'font-bold underline' : 'text-muted')}>{JOB_STATE_LABELS[key].many}</span>
                                    </button>
                                </li>
                            )
                        })}
                    </ol>
                </div>
            </div>
        </section>
    )
}

export function activityYears(jobs: { createdAt: string }[]) {
    return [...new Set([new Date().getUTCFullYear(), ...jobs.map((job) => Number(job.createdAt.slice(0, 4)))])].sort((a, b) => b - a)
}
