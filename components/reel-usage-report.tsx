'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PeriodTabs } from '@/components/activity-box'
import { SegmentedToggle } from '@/components/segmented-toggle'
import { StringName, opensCustomers, type StrungString } from '@/components/string-customers'
import type { JobFilter } from '@/lib/activity-stats'
import { formatEuros } from '@/lib/domain'
import { allReels, formatReels, reelUsage, type ReelStatus, type StockReference, type UsageJob } from '@/lib/reel-usage'
import { formatMetres, type LengthsBySport } from '@/lib/string-lengths'
import { cn } from '@/lib/utils'

const STATUS_LABELS: Record<ReelStatus, string> = { open: 'En cours', new: 'Neuve', finished: 'Terminée' }
const UNIT_LABELS = { string: 'Par cordage', day: 'Par jour', month: 'Par mois', year: 'Par année' }

function Figure({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-xs font-semibold text-muted">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold leading-none tabular-nums sm:text-3xl">{value}</dd>
        </div>
    )
}

function ReelCard({ reel, onOpen }: { reel: ReturnType<typeof allReels>[number]; onOpen: (string: StrungString) => void }) {
    const { className, ...open } = opensCustomers(reel, onOpen)
    return (
        <li {...open} className={cn('border-t border-line py-4', className)}>
            <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-sm font-semibold"><StringName string={reel} /></span>
                <span className={cn('shrink-0 text-xs font-semibold', reel.status === 'open' ? 'text-acid' : 'text-muted')}>{STATUS_LABELS[reel.status]}</span>
            </div>
            <span aria-hidden="true" className="mt-2 block h-2 overflow-hidden rounded-full bg-ink/10 dark:bg-white/10"><span className="block h-full rounded-full bg-acid" style={{ width: `${reel.remainingCm / reel.lengthCm * 100}%` }} /></span>
            <p className="mt-2 text-xs text-muted">Reste {formatMetres(reel.remainingCm)} sur {formatMetres(reel.lengthCm)} · {reel.poses} raquette{reel.poses > 1 ? 's' : ''}</p>
            <p className="mt-0.5 text-xs text-muted">Achetée le {new Date(reel.createdAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })} · {formatEuros(reel.purchaseCents / 100)}</p>
        </li>
    )
}

// Ce qui est sorti des bobines sur la période choisie, puis l'état actuel de chaque bobine achetée.
export function ReelUsageReport({ jobs, references, lengths, filter, onChange, years, onOpen }: {
    jobs: UsageJob[]
    references: StockReference[]
    lengths: LengthsBySport
    filter: JobFilter
    onChange: (filter: JobFilter) => void
    years: number[]
    onOpen: (string: StrungString, period: string) => void
}) {
    const [view, setView] = useState<'string' | 'time'>('string')
    const usage = reelUsage(jobs, references, lengths, filter)
    const reels = allReels(jobs, references, lengths)
    const active = reels.filter(({ status }) => status !== 'finished')
    const finished = reels.filter(({ status }) => status === 'finished')
    const lines = view === 'string'
        ? usage.rows
        : usage.timeline.filter((point) => usage.unit !== 'day' || point.poses > 0).map(({ label, ...point }) => ({ name: label, customers: [], ...point }))
    const openRow = (string: StrungString) => onOpen(string, 'avec ces filtres')
    const openReel = (string: StrungString) => onOpen(string, 'sur cette bobine')
    const sharedHybrid = view === 'string' && usage.rows.reduce((sum, row) => sum + row.poses, 0) > usage.poses

    return (
        <section aria-labelledby="reel-usage" className="border border-line bg-surface">
            <div className="px-4 pt-4 sm:px-5">
                <div className="flex flex-col gap-x-6 sm:flex-row sm:items-center sm:justify-between">
                    <h2 id="reel-usage" className="font-display text-2xl font-bold uppercase">Bobines consommées</h2>
                    <PeriodTabs period={filter.period} onChange={(period) => onChange({ ...filter, period })} years={years} />
                </div>
                <dl className="mt-4 grid grid-cols-[1.2fr_1fr_1fr] items-end gap-4">
                    <div>
                        <dt className="text-xs font-semibold text-muted">Bobines</dt>
                        <dd className="mt-1 font-display text-5xl font-bold leading-none tabular-nums sm:text-6xl">{formatReels(usage.reels)}</dd>
                    </div>
                    <Figure label="Cordage utilisé" value={formatMetres(usage.cm)} />
                    <Figure label="Raquettes" value={String(usage.poses)} />
                </dl>
                {usage.estimatedCm > 0 && <p className="mt-3 text-xs text-muted">Dont {formatMetres(usage.estimatedCm)} estimés : ces raquettes n’ont pas de longueur enregistrée, on prend celle réglée pour leur sport.</p>}
            </div>

            {usage.cm === 0 ? (
                <p className="px-4 py-6 text-sm text-muted sm:px-5">Aucune bobine de l’atelier utilisée avec ces filtres.</p>
            ) : (
                <>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5">
                        <h3 className="text-sm font-semibold">Mètres {UNIT_LABELS[view === 'string' ? 'string' : usage.unit].toLowerCase()}</h3>
                        <SegmentedToggle label="Regrouper" options={[['string', UNIT_LABELS.string], ['time', UNIT_LABELS[usage.unit]]]} value={view} onChange={setView} />
                    </div>
                    {view === 'string' ? (
                        <ul className="mt-3 space-y-3 px-4 sm:px-5">
                            {usage.rows.filter(({ cm }) => cm > 0).map((row, index) => (
                                <li key={index} onClick={() => openRow(row)} title={`${row.name} : ${formatMetres(row.cm)}, ${formatReels(row.reels)} bobine${row.reels >= 2 ? 's' : ''}`} className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-sm hover:bg-acid/10 sm:grid-cols-[14rem_1fr_4rem]">
                                    <span className="min-w-0 font-semibold"><StringName string={row} /></span>
                                    <span className="text-right font-semibold tabular-nums sm:order-3">{formatMetres(row.cm)}</span>
                                    <span aria-hidden="true" className="col-span-2 block h-3 sm:order-2 sm:col-span-1"><span className="block h-full rounded-r-sm bg-acid" style={{ width: `${row.cm / usage.rows[0].cm * 100}%` }} /></span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="mt-3 px-3 sm:px-5">
                            <div className="h-44 w-full" role="img" aria-label={`Mètres de cordage utilisés, ${UNIT_LABELS[usage.unit].toLowerCase()}. Le détail est dans le tableau.`}>
                                <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 176 }}>
                                    <BarChart data={usage.timeline.map((point) => ({ ...point, metres: point.cm / 100 }))} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
                                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={12} />
                                        <YAxis axisLine={false} tickLine={false} unit=" m" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                                        <Tooltip cursor={{ fill: 'var(--surface-strong)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--foreground)' }}
                                            formatter={(value, _name, item) => [`${formatMetres(Number(value) * 100)} · ${formatReels(item.payload.reels)} bobine${item.payload.reels >= 2 ? 's' : ''}`, 'Cordage']} />
                                        <Bar dataKey="metres" fill="var(--accent)" maxBarSize={36} radius={[2, 2, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    <div className="px-4 pb-4 pt-6 sm:px-5">
                        <h3 className="text-sm font-semibold">Tableau des consommations</h3>
                        <table className="mt-2 w-full text-left text-sm tabular-nums">
                            <thead>
                                <tr className="text-xs text-muted">
                                    <th scope="col" className="border-b border-line py-2 pr-2 font-medium">{view === 'string' ? 'Cordage' : 'Période'}</th>
                                    {['Raquettes', 'Mètres', 'Bobines'].map((title) => <th key={title} scope="col" className="border-b border-line py-2 pl-2 text-right font-medium">{title}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {lines.map((line, index) => (
                                    <tr key={index} onClick={line.customers.length ? () => openRow(line) : undefined} className={cn('border-b border-line', line.customers.length > 0 && 'cursor-pointer hover:bg-acid/10', line.poses === 0 && 'text-muted')}>
                                        <th scope="row" className="py-2.5 pr-2 font-normal"><StringName string={line} /></th>
                                        <td className="py-2.5 pl-2 text-right">{line.poses}</td>
                                        <td className="whitespace-nowrap py-2.5 pl-2 text-right">{formatMetres(line.cm)}</td>
                                        <td className={cn('py-2.5 pl-2 text-right', line.poses > 0 && 'font-semibold')}>{formatReels(line.reels)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="font-semibold">
                                    <th scope="row" className="py-2.5 pr-2">Total</th>
                                    <td className="py-2.5 pl-2 text-right">{usage.poses}</td>
                                    <td className="whitespace-nowrap py-2.5 pl-2 text-right">{formatMetres(usage.cm)}</td>
                                    <td className="py-2.5 pl-2 text-right">{formatReels(usage.reels)}</td>
                                </tr>
                            </tfoot>
                        </table>
                        {sharedHybrid && <p className="text-xs text-muted">Une raquette hybride apparaît dans ses deux cordages, mais compte une seule fois dans le total.</p>}
                    </div>
                </>
            )}

            <div className="border-t border-line px-4 py-4 sm:px-5">
                <h3 className="text-sm font-semibold">Toutes les bobines · {reels.length}</h3>
                <p className="mt-1 text-xs text-muted">Leur état aujourd’hui, quels que soient les filtres. Cliquez sur une bobine pour voir ses joueurs.</p>
                {reels.length === 0 && <p className="mt-3 text-sm text-muted">Aucune bobine enregistrée. Ajoutez les vôtres dans <Link href="/stock" className="font-semibold underline underline-offset-4">Stock</Link>.</p>}
                {active.length > 0 && <ul className="mt-3 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{active.map((reel) => <ReelCard key={reel.id} reel={reel} onOpen={openReel} />)}</ul>}
                {finished.length > 0 && (
                    <details open className="group mt-1">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid">
                            {finished.length} bobine{finished.length > 1 ? 's' : ''} terminée{finished.length > 1 ? 's' : ''} <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{finished.map((reel) => <ReelCard key={reel.id} reel={reel} onOpen={openReel} />)}</ul>
                    </details>
                )}
            </div>
        </section>
    )
}
