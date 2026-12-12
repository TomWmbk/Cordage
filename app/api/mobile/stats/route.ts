import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { activityStats } from '@/lib/activity-stats'
import { paymentSelect } from '@/lib/customer-balance'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
    const { id: userId } = await requireRole('stringer')
    const requested = Number(new URL(request.url).searchParams.get('year'))
    const year = Number.isInteger(requested) && requested > 2000 ? requested : new Date().getUTCFullYear()
    const jobs = await db.racketJob.findMany({
        where: { userId },
        select: { createdAt: true, materialCost: true, cost: true, isDone: true, customerId: true, stringName: true, stringSource: true, stringReferenceId: true, ...paymentSelect },
    })
    const stats = activityStats(jobs.map((job) => ({ ...job, createdAt: job.createdAt.toISOString() })), year)
    return NextResponse.json({ ok: true, data: { year, ...stats, reels: stats.reels.slice(0, 6) } })
}
