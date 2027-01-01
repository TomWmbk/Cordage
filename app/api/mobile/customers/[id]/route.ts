import { NextResponse } from 'next/server'
import { deleteCustomer, updateCustomer } from '@/app/(atelier)/clients/actions'
import { actionResponse, readJson, routeId, toFormData } from '@/lib/mobile-api'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { customerBalance, paymentSelect, settleJobs } from '@/lib/customer-balance'
import { jobStringLabel } from '@/lib/domain'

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
                    select: { id: true, customerId: true, sport: true, createdAt: true, tension: true, racketBrand: true, racketModel: true, stringName: true, stringSource: true, crossStringName: true, crossStringSource: true, isDone: true, isReturned: true, ...paymentSelect },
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
            linked: customer.playerId !== null,
            balanceCents: customerBalance(customer.jobs),
            jobs: settleJobs(customer.jobs).map((job) => ({
                id: job.id,
                sport: job.sport,
                createdAt: job.createdAt.toISOString(),
                tension: job.tension,
                racket: [job.racketBrand, job.racketModel].filter(Boolean).join(' '),
                stringName: jobStringLabel(job),
                price: job.price,
                isDone: job.isDone,
                isPaid: job.isPaid,
                isReturned: job.isReturned,
            })),
        },
    })
}

// Corps : { firstName, lastName?, phone?, email?, sport }
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return actionResponse(await updateCustomer(routeId((await params).id), toFormData(await readJson(request))))
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    return actionResponse(await deleteCustomer(routeId((await params).id)))
}
