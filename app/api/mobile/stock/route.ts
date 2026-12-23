import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { reelSelect, summarizeReels } from '@/lib/reel-stock'
import { createStringReference } from '@/app/(atelier)/stock/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

export const dynamic = 'force-dynamic'

export async function GET() {
    const { id: userId } = await requireRole('stringer')
    const since = new Date(Date.now() - 56 * 24 * 60 * 60 * 1000)
    const references = await db.stringReference.findMany({
        where: { userId },
        orderBy: [{ isInStock: 'desc' }, { brand: 'asc' }],
        select: {
            id: true, brand: true, model: true, gauge: true, type: true, price: true, isInStock: true,
            reelCost: true, jobsPerReel: true, lowStockEmail: true,
            purchases: { select: reelSelect, orderBy: { id: 'desc' } },
            _count: { select: { purchases: true } },
        },
    })
    const used = await db.racketJob.groupBy({
        by: ['stringReferenceId'],
        where: { userId, stringSource: 'shop', isDone: true, createdAt: { gte: since } },
        _count: { _all: true },
    })
    const usedCross = await db.racketJob.groupBy({
        by: ['crossStringReferenceId'],
        where: { userId, crossStringSource: 'shop', isDone: true, createdAt: { gte: since } },
        _count: { _all: true },
    })
    const perWeek = new Map(used.map((row) => [row.stringReferenceId, row._count._all / 8]))
    for (const row of usedCross) perWeek.set(row.crossStringReferenceId, (perWeek.get(row.crossStringReferenceId) ?? 0) + row._count._all / 8)

    return NextResponse.json({
        ok: true,
        data: references.map((reference) => {
            const { remaining, averageCost } = summarizeReels(reference.purchases)
            const capacity = reference.purchases.filter((reel) => reel.remaining > 0).reduce((sum, reel) => sum + reel.capacity, 0)
            return {
                id: reference.id,
                name: [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' '),
                brand: reference.brand,
                model: reference.model,
                gauge: reference.gauge,
                reelCost: reference.reelCost,
                jobsPerReel: reference.jobsPerReel,
                lowStockEmail: reference.lowStockEmail,
                reels: reference.purchases.map((reel) => ({ ...reel, createdAt: reel.createdAt.toISOString() })),
                type: reference.type,
                price: reference.price,
                isInStock: reference.isInStock,
                remaining,
                capacity,
                costPerJob: averageCost,
                jobsPerWeek: perWeek.get(reference.id) ?? 0,
            }
        }),
    })
}

// Corps : { brand, model, gauge?, type?, price, reelCost?, jobsPerReel?, isInStock?, lowStockEmail? }
export async function POST(request: Request) {
    return actionResponse(await createStringReference(toFormData(await readJson(request))))
}
