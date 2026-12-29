'use client'

import { useState, type ComponentProps } from 'react'
import { ActivityBox, activityYears } from '@/components/activity-box'
import { JobRow } from '@/components/job-row'
import { activityStats, filterJobs, type ActivityJob, type JobFilter, type JobState } from '@/lib/activity-stats'
import type { ReportJob } from '@/lib/report-jobs'
import { pageStyles } from '@/lib/styles'

const ACTIVE_STATES: JobState[] = ['todo', 'ready-unpaid', 'ready-paid', 'returned-unpaid']
const ALL: JobFilter = { period: 'all' }

export function ActiveJobs({ jobs, activeJobs }: { jobs: ReportJob[]; activeJobs: (ActivityJob & ComponentProps<typeof JobRow>['job'])[] }) {
    const [filter, setFilter] = useState(ALL)
    const visible = filterJobs(activeJobs, filter)

    return (
        <div className="space-y-8">
            <ActivityBox stats={activityStats(jobs, filter)} filter={filter} onChange={setFilter} years={activityYears(jobs)} states={ACTIVE_STATES} allLabel="En cours" />

            <section>
                <div className={pageStyles.sectionHeader}>
                    <h2 className={pageStyles.sectionTitle}>Raquettes en cours</h2>
                    <span className="flex items-center gap-3">
                        {visible.length < activeJobs.length && (
                            <button type="button" onClick={() => setFilter(ALL)} className="text-sm font-semibold underline underline-offset-4">Voir les {activeJobs.length}</button>
                        )}
                        <span className={pageStyles.countBadge}>{visible.length}</span>
                    </span>
                </div>
                {visible.length === 0 ? (
                    <div className={pageStyles.emptyState}>
                        <p className="font-display text-2xl font-bold uppercase text-ink dark:text-white">{activeJobs.length ? 'Aucune raquette avec ces filtres' : 'Plan de travail dégagé'}</p>
                        {!activeJobs.length && <p className="mt-2">La prochaine raquette apparaîtra ici.</p>}
                    </div>
                ) : (
                    <div className="space-y-4">{visible.map((job) => <JobRow key={job.id} job={job} />)}</div>
                )}
            </section>
        </div>
    )
}
