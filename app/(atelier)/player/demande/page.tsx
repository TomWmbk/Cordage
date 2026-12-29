import { lengthsBySport } from '@/lib/string-lengths'
import Link from 'next/link'
import { db } from '@/lib/db'
import { PageIntro } from '@/components/page-intro'
import { StringingRequestForm } from '@/components/stringing-request-form'
import { requireRole } from '@/lib/auth'
import { getRacketBrands } from '@/lib/racket-brands'
import { pageStyles } from '@/lib/styles'

export const dynamic = 'force-dynamic'

export default async function StringingRequestPage() {
    const player = await requireRole('player')
    const links = await db.customer.findMany({
        where: { playerId: player.id },
        select: {
            sport: true,
            defaultTension: true,
            user: {
                select: {
                    id: true,
                    username: true,
                    laborPrice: true,
                    stringReferences: {
                        where: { isInStock: true },
                        orderBy: { brand: 'asc' },
                        select: { id: true, brand: true, model: true, gauge: true, price: true, purchases: { select: { remainingCm: true } } },
                    },
                    stringingLengths: true,
                },
            },
        },
    })
    const stringers = await Promise.all(links.map(async ({ user, sport, defaultTension }) => ({
        id: user.id,
        name: user.username,
        laborPrice: user.laborPrice,
        // Ne transmet que la plus longue bobine : elle suffit pour savoir si le sport choisi passe.
        strings: user.stringReferences.map(({ purchases, ...reference }) => ({
            ...reference,
            longestCm: purchases.length ? Math.max(...purchases.map(({ remainingCm }) => remainingCm)) : null,
        })),
        lengths: lengthsBySport(user.stringingLengths),
        brands: await getRacketBrands(user.id),
        sport,
        defaultTension,
    })))

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow="Espace client"
                title="Demander un cordage"
                description="Décrivez votre raquette : votre cordeur reçoit la demande et l’accepte ou non."
            />
            {stringers.length === 0 ? (
                <div className={pageStyles.emptyState}>
                    <p className="font-display text-2xl font-bold uppercase text-ink dark:text-white">Aucun cordeur lié</p>
                    <p className="mt-2">Ajoutez d’abord votre cordeur depuis <Link href="/player" className="font-semibold underline">votre espace</Link>.</p>
                </div>
            ) : (
                <StringingRequestForm stringers={stringers} />
            )}
        </main>
    )
}
