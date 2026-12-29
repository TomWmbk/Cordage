'use client'

import { JOB_STATES, JOB_STATE_LABELS, ROLLING_PERIODS, activityStats, type JobFilter, type JobState } from '@/lib/activity-stats'
import { SPORTS, formatEuros } from '@/lib/domain'
import { cn } from '@/lib/utils'

const segment = 'min-h-10 px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acid'
const active = 'bg-ink text-white dark:bg-foreground dark:text-background'
const idle = 'text-muted hover:text-ink dark:hover:text-white'

function Segments<T extends string | null>({ label, options, value, onChange }: {
    label: string
    options: readonly (readonly [T, string])[]
    value: unknown
    onChange: (value: T) => void
}) {
    return (
        <div role="group" aria-label={label} className="flex border border-line bg-surface-strong">
            {options.map(([key, text]) => (
                <button key={text} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn(segment, 'flex-1 whitespace-nowrap sm:flex-none', value === key ? active : idle)}>{text}</button>
            ))}
        </div>
    )
}

// Le même encadré sur le dashboard et dans les stats : mêmes filtres, mêmes règles, mêmes chiffres.
export function ActivityBox({ stats, filter, onChange, years, states = JOB_STATES, allLabel }: {
    stats: ReturnType<typeof activityStats>
    filter: JobFilter
    onChange: (filter: JobFilter) => void
    years: number[]
    states?: readonly JobState[]
    allLabel: string
}) {
    const allCount = states.reduce((sum, state) => sum + stats.states[state], 0)
    const metrics = [
        { label: 'Raquettes faites', value: String(stats.volume), detail: `${stats.total} enregistrée${stats.total > 1 ? 's' : ''}` },
        { label: 'Montant encaissé', value: formatEuros(stats.revenue), detail: stats.upcoming > 0 ? `${formatEuros(stats.upcoming)} à venir à la remise` : 'Rien à venir' },
        { label: 'Bénéfice', value: formatEuros(stats.margin), detail: `Cordage déduit : ${formatEuros(stats.costs)}${stats.unknown ? ` · ${stats.unknown} coût(s) inconnu(s)` : ''}` },
        { label: 'Solde à encaisser', value: formatEuros(stats.debt ? -stats.debt : 0), detail: 'Raquettes rendues non payées', alert: stats.debt > 0 },
    ]

    return (
        <section aria-label="Activité" className="sport-panel">
            <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex gap-2">
                    <div className="flex-1 sm:flex-none">
                        <Segments label="Période" value={filter.period} onChange={(period) => onChange({ ...filter, period })}
                            options={[...ROLLING_PERIODS.map(([key, label]) => [key, label] as const), ['all', 'Tout'] as const]} />
                    </div>
                    <select
                        aria-label="Année"
                        value={typeof filter.period === 'number' ? filter.period : ''}
                        onChange={(event) => onChange({ ...filter, period: event.target.value ? Number(event.target.value) : 'all' })}
                        className={cn('border border-line px-2 text-sm font-semibold', typeof filter.period === 'number' ? active : 'bg-surface-strong text-muted')}
                    >
                        <option value="">Année</option>
                        {years.map((year) => <option key={year} value={year}>{year}</option>)}
                    </select>
                </div>
                <Segments label="Sport" value={filter.sport ?? null} onChange={(sport) => onChange({ ...filter, sport })}
                    options={[[null, 'Tous'] as const, ...SPORTS.map((sport) => [sport, sport] as const)]} />
            </div>

            <dl className="grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
                {metrics.map(({ label, value, detail, alert }) => (
                    <div key={label} className="bg-surface px-4 py-4">
                        <dt className="text-xs font-semibold text-muted">{label}</dt>
                        <dd className={cn('metric-number mt-1 font-display text-3xl font-bold leading-none sm:text-4xl', alert && 'text-red-700 dark:text-red-300')}>{value}</dd>
                        <dd className="mt-2 text-xs text-muted">{detail}</dd>
                    </div>
                ))}
            </dl>

            <div role="group" aria-label="État des raquettes" className="flex flex-wrap gap-2 border-t border-line p-3">
                {([[null, allLabel, allCount], ...states.map((state) => [state, JOB_STATE_LABELS[state].many, stats.states[state]] as const)] as const).map(([state, label, count]) => {
                    const pressed = (filter.state ?? null) === state
                    return (
                        <button key={label} type="button" aria-pressed={pressed} onClick={() => onChange({ ...filter, state: pressed ? null : state })}
                            className={cn('flex min-h-10 items-center gap-2 border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid', pressed ? cn('border-ink dark:border-foreground', active) : cn('border-line bg-surface-strong', idle))}>
                            {label}
                            <span className={cn('tabular-nums', !pressed && state === 'returned-unpaid' && count > 0 ? 'text-red-700 dark:text-red-300' : !pressed && 'text-ink dark:text-white')}>{count}</span>
                        </button>
                    )
                })}
            </div>
        </section>
    )
}

export function activityYears(jobs: { createdAt: string }[]) {
    return [...new Set([new Date().getUTCFullYear(), ...jobs.map((job) => Number(job.createdAt.slice(0, 4)))])].sort((a, b) => b - a)
}
