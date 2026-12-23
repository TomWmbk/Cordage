import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { STRING_FILTERS, activityStats, type StringFilter } from '@/lib/activity-stats'
import { SPORTS } from '@/lib/domain'

export const dynamic = 'force-dynamic'

// Paramètres : year (ou "all"), sport?, string? ("shop" | "player" | "hybrid")
export async function GET(request: Request) {
    const { id: userId } = await requireRole('stringer')
    const params = new URL(request.url).searchParams
    const requested = Number(params.get('year'))
    const year = params.get('year') === 'all' ? 'all' : Number.isInteger(requested) && requested > 2000 ? requested : new Date().getUTCFullYear()
    const sport = SPORTS.find((value) => value === params.get('sport')) ?? null
    const string = STRING_FILTERS.find((value) => value === params.get('string')) as StringFilter | undefined ?? null
    const jobs = await db.racketJob.findMany({
        where: { userId },
        select: {
            createdAt: true, materialCost: true, cost: true, isDone: true, customerId: true,
            stringName: true, stringSource: true, stringReferenceId: true,
            crossStringSource: true, crossStringName: true, crossStringReferenceId: true,
            price: true, isPaid: true, isReturned: true, receivedCents: true, creditAppliedCents: true,
            customer: { select: { sport: true } },
        },
    })
    const all = jobs.map(({ customer, ...job }) => ({ ...job, sport: customer.sport, createdAt: job.createdAt.toISOString() }))
    const stats = activityStats(all, year, { sport, string })
    const years = [...new Set([new Date().getUTCFullYear(), ...all.map((job) => new Date(job.createdAt).getUTCFullYear())])].sort((a, b) => b - a)
    return NextResponse.json({ ok: true, data: { year: year === 'all' ? 0 : year, years, sport, string, ...stats, reels: stats.reels.slice(0, 6) } })
}
