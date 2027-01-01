import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { posesLeft, reelSelect, summarizeReels } from '@/lib/reel-stock'
import { loadLengths } from '@/lib/reel-inventory'
import { poseLength } from '@/lib/string-lengths'
import { createStringReference } from '@/app/(atelier)/stock/actions'
import { actionResponse, readJson, toFormData } from '@/lib/mobile-api'

export const dynamic = 'force-dynamic'

export async function GET() {
    const { id: userId, lowStockPoses } = await requireRole('stringer')
    const since = new Date(Date.now() - 56 * 24 * 60 * 60 * 1000)
    const references = await db.stringReference.findMany({
        where: { userId },
        orderBy: [{ isInStock: 'desc' }, { brand: 'asc' }],
        select: {
            id: true, brand: true, model: true, sport: true, gauge: true, type: true, price: true, isInStock: true,
            reelCost: true, jobsPerReel: true, lowStockEmail: true, lowStockPoses: true,
            purchases: { select: reelSelect, orderBy: { id: 'desc' } },
        },
    })
    const recent = { userId, isDone: true, createdAt: { gte: since } }
    const [lengths, mains, crosses] = await Promise.all([
        loadLengths(db, userId),
        db.racketJob.groupBy({ by: ['stringReferenceId'], where: { ...recent, reelCm: { not: null } }, _sum: { reelCm: true } }),
        db.racketJob.groupBy({ by: ['crossStringReferenceId'], where: { ...recent, crossReelCm: { not: null } }, _sum: { crossReelCm: true } }),
    ])
    const cmPerWeek = new Map(mains.map((row) => [row.stringReferenceId, (row._sum.reelCm ?? 0) / 8]))
    for (const row of crosses) cmPerWeek.set(row.crossStringReferenceId, (cmPerWeek.get(row.crossStringReferenceId) ?? 0) + (row._sum.crossReelCm ?? 0) / 8)

    return NextResponse.json({
        ok: true,
        data: references.map((reference) => {
            const poseCm = poseLength(lengths, reference.sport)
            const { remainingCm, poses, costPerPose } = summarizeReels(reference.purchases, poseCm)
            const openReels = reference.purchases.filter((reel) => reel.remainingCm > 0)
            return {
                id: reference.id,
                name: [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' '),
                brand: reference.brand,
                model: reference.model,
                gauge: reference.gauge,
                sport: reference.sport,
                reelCost: reference.reelCost,
                jobsPerReel: reference.jobsPerReel,
                lowStockEmail: reference.lowStockEmail,
                // Seuil propre au cordage (null : le général), puis celui qui s'applique.
                lowStockPoses: reference.lowStockPoses,
                alertPoses: reference.lowStockPoses ?? lowStockPoses,
                reels: reference.purchases.map((reel) => ({
                    ...reel,
                    createdAt: reel.createdAt.toISOString(),
                    // Lus par les versions 0.2 de l'app Android.
                    capacity: Math.floor(reel.lengthCm / poseCm),
                    remaining: Math.floor(reel.remainingCm / poseCm),
                })),
                type: reference.type,
                price: reference.price,
                isInStock: reference.isInStock,
                poseCm,
                remainingCm,
                lengthCm: openReels.reduce((sum, reel) => sum + reel.lengthCm, 0),
                remaining: poses,
                capacity: posesLeft(openReels.map((reel) => ({ remainingCm: reel.lengthCm })), poseCm),
                costPerJob: costPerPose,
                jobsPerWeek: (cmPerWeek.get(reference.id) ?? 0) / poseCm,
            }
        }),
    })
}

// Corps : { brand, model, sport?, gauge?, type?, price, isInStock?, lowStockEmail? } et, pour créer la
// première bobine, { purchasePrice, length, remainingLength? } en mètres
export async function POST(request: Request) {
    return actionResponse(await createStringReference(toFormData({ isInStock: true, ...await readJson(request) })))
}
