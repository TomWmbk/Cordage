import { db } from './db'
import { paymentSelect, settleJobs } from './customer-balance'
import { customerDisplayName, stringDisplayName } from './domain'
import type { ActivityJob, ShopString } from './activity-stats'

export type ReportJob = ActivityJob & { id: number; customerName: string; racket: string; receivedCents: number; creditCents: number }

// Toutes les poses du cordeur, dans la forme lue par le bandeau du dashboard, les stats et l'app mobile.
export async function getReportJobs(userId: number): Promise<ReportJob[]> {
    const jobs = await db.racketJob.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
            id: true, createdAt: true, materialCost: true, cost: true, isDone: true, isReturned: true, customerId: true, sport: true,
            racketBrand: true, racketModel: true,
            stringName: true, stringSource: true, stringReferenceId: true,
            crossStringSource: true, crossStringName: true, crossStringReferenceId: true,
            ...paymentSelect,
            customer: { select: { firstName: true, lastName: true } },
        },
    })
    return settleJobs(jobs).map(({ customer, racketBrand, racketModel, ...job }) => ({
        ...job,
        createdAt: job.createdAt.toISOString(),
        customerName: customerDisplayName(customer),
        racket: [racketBrand, racketModel].filter(Boolean).join(' '),
    }))
}

// Tous les cordages du stock, y compris ceux retirés de la vente.
export async function getShopStrings(userId: number): Promise<ShopString[]> {
    const references = await db.stringReference.findMany({
        where: { userId },
        select: { id: true, brand: true, model: true, gauge: true, sport: true, isInStock: true },
    })
    return references.map(({ id, sport, isInStock, ...reference }) => ({ id, sport, isInStock, name: stringDisplayName(reference) }))
}
