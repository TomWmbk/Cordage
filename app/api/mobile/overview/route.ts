import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { customerBalances, paymentSelect, settleJobs } from '@/lib/customer-balance'
import { availableStringReference, lowStock, lowStockSelect, posesLeft } from '@/lib/reel-stock'
import { loadLengths } from '@/lib/reel-inventory'
import { poseLength, smallestCut } from '@/lib/string-lengths'
import { jobState } from '@/lib/activity-stats'
import { DEFAULT_READY_MESSAGE, READY_FIELDS, renderReadyMessage } from '@/lib/ready-message'
import { calculateJobPrice, formatUserReference, jobStringLabel } from '@/lib/domain'
import { getRacketBrands } from '@/lib/racket-brands'

export const dynamic = 'force-dynamic'

export async function GET() {
    const user = await requireRole('stringer')
    const userId = user.id
    const lengths = await loadLengths(db, userId)

    const [customers, allJobs, strings, pendingStringing, pendingLinks, brands, references] = await Promise.all([
        db.customer.findMany({
            where: { userId },
            orderBy: { firstName: 'asc' },
            select: { id: true, firstName: true, lastName: true, phone: true, sport: true, defaultTension: true },
        }),
        db.racketJob.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            select: { id: true, customerId: true, isDone: true, isReturned: true, createdAt: true, racketBrand: true, racketModel: true, tension: true, stringReferenceId: true, stringSource: true, stringName: true, crossStringSource: true, crossStringReferenceId: true, crossStringName: true, ...paymentSelect },
        }),
        db.stringReference.findMany({
            where: { userId, ...availableStringReference(smallestCut(lengths)) },
            orderBy: { brand: 'asc' },
            select: { id: true, brand: true, model: true, sport: true, gauge: true, price: true, purchases: { select: { remainingCm: true } } },
        }),
        db.stringingRequest.count({ where: { stringerId: userId, status: 'pending' } }),
        db.linkRequest.count({ where: { stringerId: userId, initiatedBy: 'player' } }),
        getRacketBrands(userId),
        db.stringReference.findMany({ where: { userId }, select: { price: true, ...lowStockSelect } }),
    ])
    // Le plan de travail part du même calcul que les stats et les clients : mêmes montants, mêmes états.
    const open = new Map(settleJobs(allJobs).filter((job) => jobState(job) !== 'closed').map((job) => [job.id, job]))
    const jobs = await db.racketJob.findMany({
        where: { userId, id: { in: [...open.keys()] } },
        include: { customer: { select: { id: true, firstName: true, lastName: true, phone: true } } },
        orderBy: { createdAt: 'desc' },
    })
    const priceOf = new Map(references.map((reference) => [reference.id, reference.price]))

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
            user: { username: user.username, email: user.email, laborPrice: user.laborPrice, lowStockPoses: user.lowStockPoses, reference: formatUserReference(user), readyTemplate: user.readyMessage ?? DEFAULT_READY_MESSAGE, readyFields: READY_FIELDS },
            lengths,
            brands,
            pendingRequests: pendingStringing + pendingLinks,
            lowStock: lowStock(references, user.lowStockPoses, lengths),
            jobs: jobs.map((job) => ({
                id: job.id,
                customerId: job.customer.id,
                customerName: [job.customer.firstName, job.customer.lastName].filter(Boolean).join(' '),
                phone: job.customer.phone,
                sport: job.sport,
                racket: [job.racketBrand, job.racketModel].filter(Boolean).join(' '),
                racketBrand: job.racketBrand,
                racketModel: job.racketModel,
                tension: job.tension,
                stringName: jobStringLabel(job),
                stringSource: job.stringSource,
                stringId: job.stringReferenceId,
                playerStringName: job.stringSource === 'player' && job.stringName !== 'Bobine du joueur' ? job.stringName : null,
                crossStringSource: job.crossStringSource,
                crossStringId: job.crossStringReferenceId,
                crossPlayerStringName: job.crossStringSource === 'player' && job.crossStringName !== 'Bobine du joueur' ? job.crossStringName : null,
                price: job.price,
                discount: Math.max(0, Math.round((calculateJobPrice({
                    laborPrice: user.laborPrice,
                    stringPrice: job.stringReferenceId ? priceOf.get(job.stringReferenceId) ?? null : null,
                    stringSource: job.stringSource === 'player' ? 'player' : 'shop',
                    discount: 0,
                    cross: job.crossStringSource ? { stringPrice: job.crossStringReferenceId ? priceOf.get(job.crossStringReferenceId) ?? null : null, stringSource: job.crossStringSource === 'player' ? 'player' : 'shop' } : null,
                }) - job.price) * 100) / 100),
                priceLocked: job.isPaid || job.isReturned || (job.receivedCents ?? 0) > 0 || job.creditAppliedCents > 0,
                receivedCents: open.get(job.id)!.receivedCents,
                dueCents: open.get(job.id)!.dueCents,
                isDone: job.isDone,
                isPaid: open.get(job.id)!.isPaid,
                isReturned: job.isReturned,
                createdAt: job.createdAt.toISOString(),
                readyMessage: renderReadyMessage(user.readyMessage, { ...job, dueCents: open.get(job.id)!.dueCents, customerFirstName: job.customer.firstName, atelierName: user.username }),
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
                    lastPlayerStringName: last?.stringSource === 'player' && last.stringName !== 'Bobine du joueur' ? last.stringName : null,
                    lastCrossStringSource: last?.crossStringSource ?? null,
                    lastCrossStringId: last?.crossStringSource === 'shop' ? last.crossStringReferenceId : null,
                    lastTension: last?.tension ?? null,
                }
            }),
            strings: strings.map((string) => ({
                id: string.id,
                name: [string.brand, string.model, string.gauge].filter(Boolean).join(' '),
                price: string.price,
                remaining: string.purchases.length ? posesLeft(string.purchases, poseLength(lengths, string.sport)) : null,
                sport: string.sport,
                longestCm: string.purchases.length ? Math.max(...string.purchases.map(({ remainingCm }) => remainingCm)) : null,
            })),
        },
    })
}
