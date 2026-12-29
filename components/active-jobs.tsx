'use client'

import Link from 'next/link'
import { useState, type ComponentProps } from 'react'
import { ActivityBox, activityYears } from '@/components/activity-box'
import { JobRow } from '@/components/job-row'
import { activityStats, filterJobs, type ActivityJob, type JobFilter } from '@/lib/activity-stats'
import type { ReportJob } from '@/lib/report-jobs'
import { pageStyles } from '@/lib/styles'

const ALL: JobFilter = { period: 'all' }

export function ActiveJobs({ jobs, activeJobs, readyTemplate }: { readyTemplate: string | null; jobs: ReportJob[]; activeJobs: (ActivityJob & ComponentProps<typeof JobRow>['job'])[] }) {
    const [filter, setFilter] = useState(ALL)
    const visible = filterJobs(activeJobs, filter)
    const stats = activityStats(jobs, filter)
    // Les raquettes rendues et payées comptent dans l'encadré mais ne sont plus sur le plan de travail.
    const closed = stats.total - visible.length

    return (
        <div className="space-y-8">
            <ActivityBox stats={stats} filter={filter} onChange={setFilter} years={activityYears(jobs)} />

            <section>
                <div className={pageStyles.sectionHeader}>
                    <h2 className={pageStyles.sectionTitle}>Raquettes en cours</h2>
                    <span className="flex items-center gap-3">
                        {visible.length < activeJobs.length && (
                            <button type="button" onClick={() => setFilter(ALL)} className="text-sm font-semibold underline underline-offset-4">Tout voir</button>
                        )}
                        <span className={pageStyles.countBadge}>{visible.length}</span>
                    </span>
                </div>
                {visible.length === 0 ? (
                    <div className={pageStyles.emptyState}>
                        <p className="font-display text-2xl font-bold uppercase text-ink dark:text-white">{activeJobs.length ? 'Aucune raquette en cours avec ces filtres' : 'Plan de travail dégagé'}</p>
                        {!activeJobs.length && <p className="mt-2">La prochaine raquette apparaîtra ici.</p>}
                    </div>
                ) : (
                    <div className="space-y-4">{visible.map((job) => <JobRow key={job.id} job={job} readyTemplate={readyTemplate} />)}</div>
                )}
                {closed > 0 && <p className="mt-4 text-sm text-muted">{closed} raquette{closed > 1 ? 's' : ''} rendue{closed > 1 ? 's' : ''} et payée{closed > 1 ? 's' : ''}, à retrouver dans les <Link href="/stats" className="font-semibold underline underline-offset-4">stats</Link>.</p>}
            </section>
        </div>
    )
}
