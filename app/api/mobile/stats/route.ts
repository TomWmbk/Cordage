import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth'
import { STATE_FILTERS, activityStats, filterJobs, parseJobFilter } from '@/lib/activity-stats'
import { getReportJobs, getStockReferences } from '@/lib/report-jobs'
import { allReels, reelUsage } from '@/lib/reel-usage'
import { loadLengths } from '@/lib/reel-inventory'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

// Paramètres : period ("1m" | "6m" | "12m" | "all" | année), sport?, string? ("shop" | "player" | "hybrid"), state?
export async function GET(request: Request) {
    const { id: userId } = await requireRole('stringer')
    const filter = parseJobFilter(new URL(request.url).searchParams)
    const [all, references, lengths] = await Promise.all([getReportJobs(userId), getStockReferences(userId), loadLengths(db, userId)])
    const { states, ...stats } = activityStats(all, filter, new Date(), references)
    const years = [...new Set([new Date().getUTCFullYear(), ...all.map((job) => Number(job.createdAt.slice(0, 4)))])].sort((a, b) => b - a)

    return NextResponse.json({
        ok: true,
        data: {
            ...stats,
            years,
            usage: reelUsage(all, references, lengths, filter),
            allReels: allReels(all, references, lengths),
            states: STATE_FILTERS.map((state) => ({ state, count: states[state] })),
            jobs: filter.state ? filterJobs(all, filter).slice(0, 50).map(({ id, customerId, customerName, sport, racket, price, dueCents, isReturned, createdAt }) => ({ id, customerId, customerName, sport, racket, price, dueCents, isReturned, createdAt })) : [],
            // Lus par les versions 0.2 à 0.4 de l'app Android.
            upcoming: 0,
            year: typeof filter.period === 'number' ? filter.period : 0,
            months: stats.timeline.slice(-12).map(({ volume, revenue }, month) => ({ month, volume, revenue })),
            outstanding: stats.debt,
            returnedUnpaid: stats.debt,
        },
    })
}
