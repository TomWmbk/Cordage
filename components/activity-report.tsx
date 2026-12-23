'use client'

import { useState } from 'react'
import { activityStats, type ActivityJob, type StringFilter } from '@/lib/activity-stats'
import { SPORTS, formatEuros } from '@/lib/domain'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { ChevronDown } from 'lucide-react'

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const STRING_LABELS: [StringFilter | '', string][] = [['', 'Tous les cordages'], ['shop', 'Bobine atelier'], ['player', 'Bobine joueur'], ['hybrid', 'Hybride']]
const selectStyle = 'h-9 min-w-0 border border-line bg-surface px-3 text-sm'

export function ActivityReport({ jobs }: { jobs: ActivityJob[] }) {
    const currentYear = new Date().getFullYear()
    const [year, setYear] = useState<number | 'all'>(currentYear)
    const [sport, setSport] = useState('')
    const [string, setString] = useState<StringFilter | ''>('')
    const [metric, setMetric] = useState<'revenue' | 'volume'>('revenue')
    const years = [...new Set([currentYear, ...jobs.map(j => new Date(j.createdAt).getUTCFullYear())])].sort((a, b) => b - a)
    const filter = { sport: sport || null, string: string || null }
    const stats = activityStats(jobs, year, filter)
    const chart = year === 'all'
        ? years.slice().reverse().map(y => ({ label: String(y), ...activityStats(jobs, y, filter) }))
        : stats.months.map(m => ({ ...m, label: new Date(Date.UTC(year, m.month, 1)).toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }) }))
    const busiest = Math.max(1, ...stats.week)
    const filtered = Boolean(sport || string)

    return <section className="mb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold uppercase">Vue d’ensemble</h2>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                <select aria-label="Période des statistiques" value={year} onChange={e => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))} className={selectStyle}>
                    {years.map(y => <option key={y} value={y}>{y}</option>)}<option value="all">Toutes les années</option>
                </select>
                <select aria-label="Sport" value={sport} onChange={e => setSport(e.target.value)} className={selectStyle}>
                    <option value="">Tous les sports</option>
                    {SPORTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select aria-label="Cordage" value={string} onChange={e => setString(e.target.value as StringFilter | '')} className={`${selectStyle} col-span-2`}>
                    {STRING_LABELS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </div>
        </div>

        <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-6">
            {[
                ['CA encaissé', formatEuros(stats.revenue)],
                [stats.unknown ? 'Marge partielle*' : 'Marge après matière', formatEuros(stats.margin)],
                ['Poses réalisées', stats.volume],
                ['À encaisser', formatEuros(stats.outstanding)],
                ['Ticket moyen', formatEuros(stats.average)],
                ['Clients', stats.customers],
            ].map(([label, value]) => <div key={label} className="bg-surface px-4 py-3 sm:px-5"><p className="text-xs text-muted">{label}</p><p className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">{value}</p></div>)}
        </div>

        <div className="border border-line bg-surface">
            <h3 className="border-b border-line px-4 py-3 text-sm font-semibold">Par sport</h3>
            <ul className="divide-y divide-line sm:hidden">{stats.sports.map(row => <li key={row.sport} className="px-4 py-3">
                <p className="flex justify-between font-semibold"><span>{row.sport}</span><span className="tabular-nums">{row.total} poses</span></p>
                <p className="mt-1 text-sm text-muted">{row.todo} à corder · {row.ready} prêtes · {row.returned} rendues</p>
                {(row.returnedUnpaid > 0 || row.due > 0) && <p className="mt-1 text-sm"><span className={row.returnedUnpaid ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}>{row.returnedUnpaid} rendues non payées</span> · {formatEuros(row.due)} à encaisser</p>}
            </li>)}</ul>
            <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr>{['Sport', 'Poses', 'À corder', 'Prêtes', 'Rendues', 'Rendues non payées', 'À encaisser'].map(h => <th key={h} className="border-b border-line px-4 py-2 font-medium text-muted">{h}</th>)}</tr></thead>
                    <tbody>{stats.sports.map(row => <tr key={row.sport} className="border-b border-line last:border-0">
                        <td className="px-4 py-3 font-semibold">{row.sport}</td>
                        <td className="px-4 py-3 tabular-nums">{row.total}</td>
                        <td className="px-4 py-3 tabular-nums">{row.todo}</td>
                        <td className="px-4 py-3 tabular-nums">{row.ready}</td>
                        <td className="px-4 py-3 tabular-nums">{row.returned}</td>
                        <td className={`px-4 py-3 tabular-nums ${row.returnedUnpaid ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}`}>{row.returnedUnpaid}</td>
                        <td className="px-4 py-3 tabular-nums">{formatEuros(row.due)}</td>
                    </tr>)}</tbody>
                </table>
            </div>
            {!stats.sports.length && <p className="px-4 py-4 text-sm text-muted">Aucune pose sur cette période{filtered ? ' avec ces filtres' : ''}.</p>}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
            <div className="border border-line bg-surface px-3 pt-4 sm:px-5 lg:col-span-2">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">{year === 'all' ? 'Évolution annuelle' : 'Évolution mensuelle'}</h3>
                    <div className="flex gap-1 bg-surface-strong p-1">{([['revenue', 'CA (€)'], ['volume', 'Poses']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)} className={`px-3 py-1 text-xs transition-colors ${metric === key ? 'bg-ink text-white dark:bg-foreground dark:text-background' : 'text-muted'}`}>{label}</button>)}</div>
                </div>
                <div className="h-48 w-full sm:h-56" role="img" aria-label={`Évolution du ${metric === 'revenue' ? 'CA' : 'nombre de poses'} en ${year === 'all' ? 'toutes années' : year}`}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 192 }}>
                        <BarChart data={chart} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={12} />
                            <YAxis axisLine={false} tickLine={false} allowDecimals={metric === 'revenue'} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                            <Tooltip cursor={{ fill: 'var(--surface-strong)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--foreground)' }} formatter={value => metric === 'revenue' ? formatEuros(Number(value)) : `${value} poses`} />
                            <Bar dataKey={metric} name={metric === 'revenue' ? 'CA' : 'Poses'} fill="var(--accent)" maxBarSize={36} radius={[2, 2, 0, 0]} />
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

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <span>Matière connue : {formatEuros(stats.costs)}</span><span>Rendu non payé : {formatEuros(stats.returnedUnpaid)}</span>
            {stats.unknown > 0 && <span className="text-amber-700 dark:text-amber-400">* {stats.unknown} coût(s) inconnu(s)</span>}
        </div>
        <details className="group border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-acid">
                Détail par bobine <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-line px-4 pb-4">
                <p className="py-3 text-xs text-muted">Recettes avec main-d’œuvre. Regroupement par référence de bobine.</p>
                <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead><tr>{['Bobine', 'Poses', 'Recettes', 'Matière', 'Marge'].map(h => <th className="border-b border-line px-2 py-2 font-medium text-muted" key={h}>{h}</th>)}</tr></thead><tbody>{stats.reels.map((r, i) => <tr key={i}><td className="px-2 py-3">{r.name}</td><td className="px-2 py-3">{r.volume}</td><td className="px-2 py-3">{formatEuros(r.revenue)}</td><td className="px-2 py-3">{formatEuros(r.cost)}{r.unknown > 0 && '*'}</td><td className="px-2 py-3 font-semibold">{formatEuros(r.revenue - r.cost)}{r.unknown > 0 && '*'}</td></tr>)}</tbody></table></div>
                {!stats.reels.length && <p className="py-4 text-sm text-muted">Aucune pose sur cette période.</p>}
            </div>
        </details>
        <p className="text-[11px] text-muted">Période basée sur la date d’ajout des poses. Marge avant charges, impôts et temps de travail ; coûts inconnus exclus.</p>
    </section>
}
