'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ActivityBox, activityYears } from '@/components/activity-box'
import { JOB_STATE_LABELS, STRING_FILTERS, activityStats, filterJobs, type JobFilter, type StringFilter } from '@/lib/activity-stats'
import type { ReportJob } from '@/lib/report-jobs'
import { formatEuros } from '@/lib/domain'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { ChevronDown } from 'lucide-react'

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const STRING_LABELS: Record<StringFilter, string> = { shop: 'Bobine atelier', player: 'Bobine joueur', hybrid: 'Hybride' }
const LIST_LIMIT = 50

export function ActivityReport({ jobs }: { jobs: ReportJob[] }) {
    const [filter, setFilter] = useState<JobFilter>({ period: 'all' })
    const [metric, setMetric] = useState<'revenue' | 'volume'>('revenue')
    const stats = activityStats(jobs, filter)
    const listed = filter.state ? filterJobs(jobs, filter) : []
    const busiest = Math.max(1, ...stats.week)

    return <section className="mb-8 space-y-4">
        <ActivityBox stats={stats} filter={filter} onChange={setFilter} years={activityYears(jobs)} allLabel="Toutes" />

        {filter.state && <div className="border border-line bg-surface">
            <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">{JOB_STATE_LABELS[filter.state].many} · {listed.length}</h2>
            <ul className="divide-y divide-line">{listed.slice(0, LIST_LIMIT).map((job) => <li key={job.id}>
                <Link href={`/clients/${job.customerId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-acid/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acid">
                    <span className="min-w-0">
                        <span className="block truncate font-semibold">{job.customerName}</span>
                        <span className="block text-xs text-muted">{[job.sport, job.racket, new Date(job.createdAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })].join(' · ')}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums">
                        <span className="block font-semibold">{formatEuros(job.price)}</span>
                        {job.dueCents > 0 && <span className={`block text-xs ${job.isReturned ? 'font-semibold text-red-700 dark:text-red-300' : 'text-muted'}`}>reste {formatEuros(job.dueCents / 100)}</span>}
                    </span>
                </Link>
            </li>)}</ul>
            {!listed.length && <p className="px-4 py-4 text-sm text-muted">Aucune raquette avec ces filtres.</p>}
            {listed.length > LIST_LIMIT && <p className="border-t border-line px-4 py-3 text-xs text-muted">Les {LIST_LIMIT} plus récentes sur {listed.length}. L’export CSV contient tout.</p>}
        </div>}

        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{stats.average > 0 && `Prix moyen ${formatEuros(stats.average)} · `}{stats.customers} client{stats.customers > 1 ? 's' : ''}</p>
            <select aria-label="Cordage" value={filter.string ?? ''} onChange={(event) => setFilter({ ...filter, string: STRING_FILTERS.find((key) => key === event.target.value) ?? null })} className="h-10 border border-line bg-surface px-3 text-sm">
                <option value="">Tous les cordages</option>
                {STRING_FILTERS.map((key) => <option key={key} value={key}>{STRING_LABELS[key]}</option>)}
            </select>
        </div>

        <div className="border border-line bg-surface">
            <h3 className="border-b border-line px-4 py-3 text-sm font-semibold">Par sport</h3>
            <ul className="divide-y divide-line sm:hidden">{stats.sports.map(row => <li key={row.sport} className="px-4 py-3">
                <p className="flex justify-between font-semibold"><span>{row.sport}</span><span className="tabular-nums">{row.total} pose{row.total > 1 ? 's' : ''}</span></p>
                <p className="mt-1 text-sm text-muted">{row.todo} à corder · {row.ready} prêtes · {row.returned} rendues</p>
                {row.returnedUnpaid > 0 && <p className="mt-1 text-sm font-semibold text-red-700 dark:text-red-300">{row.returnedUnpaid} rendue{row.returnedUnpaid > 1 ? 's' : ''} non payée{row.returnedUnpaid > 1 ? 's' : ''} · {formatEuros(-row.due)}</p>}
            </li>)}</ul>
            <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr>{['Sport', 'Poses', 'À corder', 'Prêtes', 'Rendues', 'Rendues non payées', 'Solde à encaisser'].map(h => <th key={h} className="border-b border-line px-4 py-2 font-medium text-muted">{h}</th>)}</tr></thead>
                    <tbody>{stats.sports.map(row => <tr key={row.sport} className="border-b border-line last:border-0">
                        <td className="px-4 py-3 font-semibold">{row.sport}</td>
                        <td className="px-4 py-3 tabular-nums">{row.total}</td>
                        <td className="px-4 py-3 tabular-nums">{row.todo}</td>
                        <td className="px-4 py-3 tabular-nums">{row.ready}</td>
                        <td className="px-4 py-3 tabular-nums">{row.returned}</td>
                        <td className={`px-4 py-3 tabular-nums ${row.returnedUnpaid ? 'font-semibold text-red-700 dark:text-red-300' : ''}`}>{row.returnedUnpaid}</td>
                        <td className={`px-4 py-3 tabular-nums ${row.due ? 'font-semibold text-red-700 dark:text-red-300' : ''}`}>{formatEuros(row.due ? -row.due : 0)}</td>
                    </tr>)}</tbody>
                </table>
            </div>
            {!stats.sports.length && <p className="px-4 py-4 text-sm text-muted">Aucune pose avec ces filtres.</p>}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
            <div className="border border-line bg-surface px-3 pt-4 sm:px-5 lg:col-span-2">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Évolution</h3>
                    <div className="flex gap-1 bg-surface-strong p-1">{([['revenue', 'Encaissé (€)'], ['volume', 'Poses']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)} className={`px-3 py-1 text-xs transition-colors ${metric === key ? 'bg-ink text-white dark:bg-foreground dark:text-background' : 'text-muted'}`}>{label}</button>)}</div>
                </div>
                <div className="h-48 w-full sm:h-56" role="img" aria-label={metric === 'revenue' ? 'Évolution du montant encaissé' : 'Évolution du nombre de poses'}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 192 }}>
                        <BarChart data={stats.timeline} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={12} />
                            <YAxis axisLine={false} tickLine={false} allowDecimals={metric === 'revenue'} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                            <Tooltip cursor={{ fill: 'var(--surface-strong)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--foreground)' }} formatter={value => metric === 'revenue' ? formatEuros(Number(value)) : `${value} poses`} />
                            <Bar dataKey={metric} name={metric === 'revenue' ? 'Encaissé' : 'Poses'} fill="var(--accent)" maxBarSize={36} radius={[2, 2, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                {stats.volume === 0 && stats.revenue === 0 && <p className="pb-3 text-center text-xs text-muted">Aucune activité sur cette période.</p>}
            </div>
            <div className="border border-line bg-surface px-4 py-4 sm:px-5">
                <h3 className="text-sm font-semibold">Rythme de la semaine</h3>
                <p className="mt-1 text-xs text-muted">Poses ajoutées par jour</p>
                <div className="mt-4 flex h-36 items-end gap-2" role="img" aria-label={`Poses par jour : ${DAYS.map((d, i) => `${d} ${stats.week[i]}`).join(', ')}`}>
                    {stats.week.map((count, i) => <div key={DAYS[i]} className="flex flex-1 flex-col items-center gap-1">
                        <span className="text-[11px] tabular-nums text-muted">{count || ''}</span>
                        <div className={`w-full ${count === busiest && count > 0 ? 'bg-acid' : 'bg-ink/15 dark:bg-white/15'}`} style={{ height: `${Math.max(4, (count / busiest) * 100)}px` }} />
                        <span className="text-[11px] text-muted">{DAYS[i]}</span>
                    </div>)}
                </div>
            </div>
        </div>

        <details className="group border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-acid">
                Détail par bobine <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-line px-4 pb-4">
                <p className="py-3 text-xs text-muted">Montants avec main-d’œuvre, regroupés par référence de bobine.</p>
                <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead><tr>{['Bobine', 'Poses', 'Encaissé', 'Cordage', 'Bénéfice'].map(h => <th className="border-b border-line px-2 py-2 font-medium text-muted" key={h}>{h}</th>)}</tr></thead><tbody>{stats.reels.map((r, i) => <tr key={i}><td className="px-2 py-3">{r.name}</td><td className="px-2 py-3">{r.volume}</td><td className="px-2 py-3">{formatEuros(r.revenue)}</td><td className="px-2 py-3">{formatEuros(r.cost)}{r.unknown > 0 && '*'}</td><td className="px-2 py-3 font-semibold">{formatEuros(r.revenue - r.cost)}{r.unknown > 0 && '*'}</td></tr>)}</tbody></table></div>
                {!stats.reels.length && <p className="py-4 text-sm text-muted">Aucune pose sur cette période.</p>}
            </div>
        </details>
        <p className="text-[11px] text-muted">Période basée sur la date d’ajout des poses. Bénéfice = montant encaissé moins le cordage consommé, avant charges, impôts et temps de travail ; coûts inconnus exclus.</p>
    </section>
}
