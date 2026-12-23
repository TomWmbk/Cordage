import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { calculateJobPrice, customerDisplayName, formatUserReference } from '@/lib/domain'

export const dynamic = 'force-dynamic'

export async function GET() {
    const stringer = await requireRole('stringer')
    const [stringing, links, invites] = await Promise.all([
        db.stringingRequest.findMany({
            where: { stringerId: stringer.id, status: 'pending' },
            orderBy: { createdAt: 'asc' },
            include: { customer: { select: { id: true, firstName: true, lastName: true, sport: true } } },
        }),
        db.linkRequest.findMany({
            where: { stringerId: stringer.id, initiatedBy: 'player' },
            orderBy: { createdAt: 'asc' },
            include: { player: { select: { username: true, referenceCode: true, firstName: true, lastName: true, email: true, phone: true } } },
        }),
        db.linkRequest.findMany({
            where: { stringerId: stringer.id, initiatedBy: 'stringer' },
            include: { player: { select: { username: true, referenceCode: true } }, customer: { select: { id: true, firstName: true, lastName: true } } },
        }),
    ])
    const references = await db.stringReference.findMany({
        where: { userId: stringer.id, id: { in: stringing.flatMap((request) => request.stringReferenceId ?? []) } },
        select: { id: true, brand: true, model: true, gauge: true, price: true },
    })
    const referenceById = new Map(references.map((reference) => [reference.id, reference]))

    return NextResponse.json({
        ok: true,
        data: {
            stringing: stringing.map((request) => {
                const reference = request.stringReferenceId ? referenceById.get(request.stringReferenceId) : undefined
                return {
                    id: request.id,
                    customerId: request.customer.id,
                    customerName: customerDisplayName(request.customer),
                    sport: request.sport,
                    racket: [request.racketBrand, request.racketModel].filter(Boolean).join(' '),
                    tension: request.tension,
                    stringName: request.stringSource === 'player'
                        ? `Cordage du client${request.playerStringName ? ` · ${request.playerStringName}` : ''}`
                        : reference ? [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') : 'Cordage atelier supprimé',
                    estimate: calculateJobPrice({ laborPrice: stringer.laborPrice, stringPrice: reference?.price ?? null, stringSource: request.stringSource === 'player' ? 'player' : 'shop', discount: 0 }),
                    message: request.message,
                    createdAt: request.createdAt.toISOString(),
                }
            }),
            links: links.map((request) => ({
                id: request.id,
                name: customerDisplayName({ firstName: request.player.firstName ?? request.player.username, lastName: request.player.lastName }),
                reference: formatUserReference(request.player),
                email: request.player.email,
                phone: request.player.phone,
            })),
            invites: invites.map((invite) => ({
                id: invite.id,
                customerName: invite.customer ? customerDisplayName(invite.customer) : null,
                reference: formatUserReference(invite.player),
            })),
        },
    })
}
