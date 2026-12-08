import { availableStringReference } from '@/lib/reel-stock'
import Link from 'next/link'
import { db } from '@/lib/db'
import { Header } from '@/components/header'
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
                        where: availableStringReference,
                        orderBy: { brand: 'asc' },
                        select: { id: true, brand: true, model: true, gauge: true, price: true },
                    },
                },
            },
        },
    })
    const stringers = await Promise.all(links.map(async ({ user, sport, defaultTension }) => ({
        id: user.id,
        name: user.username,
        laborPrice: user.laborPrice,
        strings: user.stringReferences,
        brands: await getRacketBrands(user.id),
        sport,
        defaultTension,
    })))

    return (
        <div className={pageStyles.wrapper}>
            <Header />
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
        </div>
    )
}
