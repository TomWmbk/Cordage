import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { customerBalance, paymentSelect } from '@/lib/customer-balance'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id: userId } = await requireRole('stringer')
    const id = Number((await params).id)
    const customer = Number.isSafeInteger(id) && id > 0
        ? await db.customer.findFirst({
            where: { id, userId },
            include: {
                jobs: {
                    orderBy: { createdAt: 'desc' },
                    select: { id: true, createdAt: true, tension: true, racketBrand: true, racketModel: true, stringName: true, stringSource: true, isDone: true, ...paymentSelect },
                },
            },
        })
        : null
    if (!customer) return NextResponse.json({ ok: false, error: 'Client introuvable' }, { status: 404 })

    return NextResponse.json({
        ok: true,
        data: {
            id: customer.id,
            firstName: customer.firstName,
            lastName: customer.lastName,
            phone: customer.phone,
            email: customer.email,
            sport: customer.sport,
            defaultTension: customer.defaultTension,
            balanceCents: customerBalance(customer.jobs),
            jobs: customer.jobs.map((job) => ({
                id: job.id,
                createdAt: job.createdAt.toISOString(),
                tension: job.tension,
                racket: [job.racketBrand, job.racketModel].filter(Boolean).join(' '),
                stringName: job.stringName ?? (job.stringSource === 'player' ? 'Bobine du joueur' : null),
                price: job.price,
                isDone: job.isDone,
                isPaid: job.isPaid,
                isReturned: job.isReturned,
            })),
        },
    })
}
