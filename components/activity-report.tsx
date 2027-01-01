'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ActivityBox, activityYears } from '@/components/activity-box'
import { STATE_FILTER_LABELS, STRING_FILTERS, activityStats, filterJobs, type JobFilter, type StringFilter } from '@/lib/activity-stats'
import type { ReportJob } from '@/lib/report-jobs'
import type { StockReference } from '@/lib/reel-usage'
import type { LengthsBySport } from '@/lib/string-lengths'
import { ReelUsageReport } from '@/components/reel-usage-report'
import { SegmentedToggle } from '@/components/segmented-toggle'
import { StringCustomersDialog, StringName, opensCustomers, type StrungString } from '@/components/string-customers'
import { formatEuros } from '@/lib/domain'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const STRING_LABELS: Record<StringFilter, string> = { shop: 'Bobine atelier', player: 'Bobine joueur', hybrid: 'Hybride' }
const LIST_LIMIT = 50
const TOP_STRINGS = 5

export function ActivityReport({ jobs, references, lengths }: { jobs: ReportJob[]; references: StockReference[]; lengths: LengthsBySport }) {
    const [filter, setFilter] = useState<JobFilter>({ period: 'all' })
    const [metric, setMetric] = useState<'revenue' | 'volume'>('revenue')
    const [allStrings, setAllStrings] = useState(false)
    const [opened, setOpened] = useState<{ string: StrungString; period: string } | null>(null)
    const stats = activityStats(jobs, filter, new Date(), references)
    const listed = filter.state ? filterJobs(jobs, filter) : []
    const busiest = Math.max(1, ...stats.week)
    const years = activityYears(jobs)

    return <section className="mb-8 space-y-4">
        <ActivityBox stats={stats} filter={filter} onChange={setFilter} years={years} />

        {filter.state && <div className="border border-line bg-surface">
            <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">{STATE_FILTER_LABELS[filter.state]} · {listed.length}</h2>
            <ul className="divide-y divide-line">{listed.slice(0, LIST_LIMIT).map((job) => <li key={job.id}>
                <Link href={`/clients/${job.customerId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-acid/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acid">
                    <span className="min-w-0">
                        <span className="block truncate font-semibold">{job.customerName}</span>
                        <span className="block text-xs text-muted">{[job.sport, job.racket, new Date(job.createdAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })].join(' · ')}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums">
                        <span className="block font-semibold">{formatEuros(job.price)}</span>
                        {job.dueCents > 0 && <span className="block text-xs font-semibold text-red-700 dark:text-red-300">à encaisser {formatEuros(-job.dueCents / 100)}</span>}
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

        <div className="border border-line bg-surface px-4 py-4 sm:px-5">
            <h3 className="text-sm font-semibold">Par sport</h3>
            <ul className="mt-2 divide-y divide-line">{stats.sports.map(row => <li key={row.sport} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-4 sm:grid-cols-[8rem_1fr_auto]">
                <span className="font-display text-xl font-bold uppercase leading-none">{row.sport}</span>
                <span className="text-right text-sm font-semibold tabular-nums sm:order-3 sm:min-w-20">{row.total} raquette{row.total > 1 ? 's' : ''}</span>
                <span className="col-span-2 sm:order-2 sm:col-span-1">
                    <span aria-hidden="true" className="block h-2 rounded-full bg-ink/10 dark:bg-white/10"><span className="block h-full rounded-full bg-acid" style={{ width: `${row.total / stats.sports[0].total * 100}%` }} /></span>
                    <span className="mt-2 block text-xs text-muted">
                        {row.todo} à corder · {row.ready} prête{row.ready > 1 ? 's' : ''} · {row.returned} rendue{row.returned > 1 ? 's' : ''}
                        {row.unpaid > 0 && <span className="font-semibold text-red-700 dark:text-red-300"> · {row.unpaid} non payée{row.unpaid > 1 ? 's' : ''}, {formatEuros(-row.due)}</span>}
                    </span>
                </span>
            </li>)}</ul>
            {!stats.sports.length && <p className="py-3 text-sm text-muted">Aucune raquette avec ces filtres.</p>}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
            <div className="border border-line bg-surface px-3 pt-4 sm:px-5 lg:col-span-2">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Évolution</h3>
                    <SegmentedToggle label="Mesure" options={[['revenue', 'Encaissé (€)'], ['volume', 'Poses']]} value={metric} onChange={setMetric} />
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

        <ReelUsageReport jobs={jobs} references={references} lengths={lengths} filter={filter} onChange={setFilter} years={years} onOpen={(string, period) => setOpened({ string, period })} />

        <section aria-labelledby="posted-strings" className="border border-line bg-surface">
            <h3 id="posted-strings" className="px-4 py-3 text-sm font-semibold">Tous les cordages · {stats.reels.length}</h3>
            <div className="border-t border-line px-4 pb-4">
                <p className="py-3 text-xs text-muted">Du plus posé au moins posé, montants avec main-d’œuvre. Cliquez sur un cordage pour voir ses joueurs.</p>
                <table className="w-full text-left text-sm tabular-nums">
                    <thead><tr>
                        <th scope="col" className="border-b border-line py-2 pr-2 font-medium text-muted">Cordage</th>
                        <th scope="col" className="border-b border-line py-2 pl-2 text-right font-medium text-muted">Poses</th>
                        {['Encaissé', 'Coût', 'Bénéfice'].map((title) => <th scope="col" className="hidden border-b border-line py-2 pl-2 text-right font-medium text-muted sm:table-cell" key={title}>{title}</th>)}
                    </tr></thead>
                    <tbody>{(allStrings ? stats.reels : stats.reels.slice(0, TOP_STRINGS)).map((reel, index) => {
                        const mark = reel.unknown > 0 ? '*' : ''
                        const [revenue, cost, margin] = [formatEuros(reel.revenue), formatEuros(reel.cost) + mark, formatEuros(reel.revenue - reel.cost) + mark]
                        return <tr key={index} {...opensCustomers(reel, (string) => setOpened({ string, period: 'avec ces filtres' }))}>
                            <th scope="row" className="py-3 pr-2 font-normal">
                                <StringName string={reel} />
                                {/* Sur téléphone, les montants passent sous le nom : rien n'est caché hors de l'écran. */}
                                <span className="mt-1 block text-xs text-muted sm:hidden">{reel.volume || reel.revenue ? `Encaissé ${revenue} · coût ${cost} · bénéfice ${margin}` : 'Pas posé sur cette période'}</span>
                            </th>
                            <td className="py-3 pl-2 text-right align-top font-semibold sm:font-normal">{reel.volume}</td>
                            <td className="hidden py-3 pl-2 text-right sm:table-cell">{revenue}</td>
                            <td className="hidden py-3 pl-2 text-right sm:table-cell">{cost}</td>
                            <td className="hidden py-3 pl-2 text-right font-semibold sm:table-cell">{margin}</td>
                        </tr>
                    })}</tbody>
                </table>
                {stats.reels.length > TOP_STRINGS && <button type="button" aria-expanded={allStrings} onClick={() => setAllStrings(!allStrings)} className="mt-2 min-h-11 w-full border border-line bg-surface-strong px-3 text-sm font-semibold hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid dark:hover:border-acid">
                    {allStrings ? 'Voir moins' : `Voir plus (${stats.reels.length - TOP_STRINGS})`}
                </button>}
                {stats.unknown > 0 && <p className="mt-3 text-xs text-muted">* Coût d’achat inconnu pour certaines poses.</p>}
                {!stats.reels.length && <p className="py-4 text-sm text-muted">Aucun cordage avec ces filtres.</p>}
            </div>
        </section>
        <p className="text-[11px] text-muted">Période basée sur la date d’ajout des poses. Bénéfice = montant encaissé moins le cordage consommé, avant charges, impôts et temps de travail ; coûts inconnus exclus.</p>
        {opened && <StringCustomersDialog {...opened} onClose={() => setOpened(null)} />}
    </section>
}
