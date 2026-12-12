import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { customerBalances, paymentForJob, paymentSelect } from '@/lib/customer-balance'
import { availableStringReference, summarizeReels } from '@/lib/reel-stock'
import { formatUserReference } from '@/lib/domain'

export const dynamic = 'force-dynamic'

export async function GET() {
    const user = await requireRole('stringer')
    const userId = user.id

    const [jobs, customers, allJobs, strings, pendingStringing, pendingLinks] = await Promise.all([
        db.racketJob.findMany({
            where: { userId, OR: [{ isDone: false }, { isPaid: false }, { isReturned: false }] },
            include: { customer: { select: { id: true, firstName: true, lastName: true, phone: true, sport: true } } },
            orderBy: { createdAt: 'desc' },
        }),
        db.customer.findMany({
            where: { userId },
            orderBy: { firstName: 'asc' },
            select: { id: true, firstName: true, lastName: true, phone: true, sport: true, defaultTension: true },
        }),
        db.racketJob.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            select: { customerId: true, createdAt: true, racketBrand: true, racketModel: true, stringReferenceId: true, stringSource: true, ...paymentSelect },
        }),
        db.stringReference.findMany({
            where: { userId, ...availableStringReference },
            orderBy: { brand: 'asc' },
            select: { id: true, brand: true, model: true, gauge: true, price: true, purchases: { select: { capacity: true, remaining: true, purchaseCents: true } } },
        }),
        db.stringingRequest.count({ where: { stringerId: userId, status: 'pending' } }),
        db.linkRequest.count({ where: { stringerId: userId, initiatedBy: 'player' } }),
    ])

    const balances = customerBalances(allJobs)
    const lastJob = new Map<number, (typeof allJobs)[number]>()
    const jobCount = new Map<number, number>()
    for (const job of allJobs) {
        if (!lastJob.has(job.customerId)) lastJob.set(job.customerId, job)
        jobCount.set(job.customerId, (jobCount.get(job.customerId) ?? 0) + 1)
    }

    return NextResponse.json({
        ok: true,
        data: {
            user: { username: user.username, laborPrice: user.laborPrice, reference: formatUserReference(user) },
            pendingRequests: pendingStringing + pendingLinks,
            jobs: jobs.map((job) => ({
                id: job.id,
                customerId: job.customer.id,
                customerName: [job.customer.firstName, job.customer.lastName].filter(Boolean).join(' '),
                phone: job.customer.phone,
                sport: job.customer.sport,
                racket: [job.racketBrand, job.racketModel].filter(Boolean).join(' '),
                tension: job.tension,
                stringName: job.stringName ?? (job.stringSource === 'player' ? 'Bobine du joueur' : null),
                price: job.price,
                dueCents: paymentForJob(job).dueCents,
                isDone: job.isDone,
                isPaid: job.isPaid,
                isReturned: job.isReturned,
                createdAt: job.createdAt.toISOString(),
            })),
            customers: customers.map((customer) => {
                const last = lastJob.get(customer.id)
                return {
                    id: customer.id,
                    firstName: customer.firstName,
                    lastName: customer.lastName,
                    phone: customer.phone,
                    sport: customer.sport,
                    defaultTension: customer.defaultTension,
                    balanceCents: balances.get(customer.id) ?? 0,
                    jobCount: jobCount.get(customer.id) ?? 0,
                    lastJobAt: last?.createdAt.toISOString() ?? null,
                    lastRacketBrand: last?.racketBrand ?? null,
                    lastRacketModel: last?.racketModel ?? null,
                    lastStringId: last?.stringSource === 'shop' ? last.stringReferenceId : null,
                    lastStringSource: last?.stringSource ?? null,
                }
            }),
            strings: strings.map((string) => ({
                id: string.id,
                name: [string.brand, string.model, string.gauge].filter(Boolean).join(' '),
                price: string.price,
                remaining: summarizeReels(string.purchases).remaining,
            })),
        },
    })
}
