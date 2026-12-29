import { db } from './db'
import type { ActivityJob } from './activity-stats'
import { paymentForJob, paymentSelect } from './customer-balance'
import { customerDisplayName } from './domain'

export type ReportJob = ActivityJob & { id: number; customerName: string; racket: string; dueCents: number }

// Toutes les poses du cordeur, dans la forme lue par le bandeau du dashboard, les stats et l'app mobile.
export async function getReportJobs(userId: number): Promise<ReportJob[]> {
    const jobs = await db.racketJob.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
            id: true, createdAt: true, materialCost: true, cost: true, isDone: true, customerId: true, sport: true,
            racketBrand: true, racketModel: true,
            stringName: true, stringSource: true, stringReferenceId: true,
            crossStringSource: true, crossStringName: true, crossStringReferenceId: true,
            ...paymentSelect,
            customer: { select: { firstName: true, lastName: true } },
        },
    })
    return jobs.map(({ customer, racketBrand, racketModel, ...job }) => ({
        ...job,
        createdAt: job.createdAt.toISOString(),
        customerName: customerDisplayName(customer),
        racket: [racketBrand, racketModel].filter(Boolean).join(' '),
        dueCents: paymentForJob(job).dueCents,
    }))
}
