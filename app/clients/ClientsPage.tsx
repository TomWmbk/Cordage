import Link from 'next/link'
import { db } from '@/lib/db'
import { Header } from '@/components/header'
import { PageIntro } from '@/components/page-intro'
import { Input } from '@/components/input'
import { Button } from '@/components/button'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { customerDisplayName, customerMatchesSearch, formatEuros } from '@/lib/domain'

export default async function ClientsPage({
    searchParams,
}: {
    searchParams: Promise<{ search?: string | string[] }>
}) {
    const { id: userId } = await requireRole('stringer')
    const searchValue = (await searchParams).search
    const search = typeof searchValue === 'string' ? searchValue.trim().slice(0, 80) : ''

    const [customers, activity, unpaid] = await Promise.all([
        db.customer.findMany({
            where: { userId },
            orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
            select: { id: true, firstName: true, lastName: true, phone: true, sport: true },
        }),
        db.racketJob.groupBy({
            by: ['customerId'],
            where: { userId },
            _count: { _all: true },
            _max: { createdAt: true },
        }),
        db.racketJob.groupBy({
            by: ['customerId'],
            where: { userId, isPaid: false },
            _sum: { price: true },
        }),
    ])

    const activityByCustomer = new Map(activity.map((row) => [row.customerId, row]))
    const unpaidByCustomer = new Map(unpaid.map((row) => [row.customerId, row._sum.price ?? 0]))
    const visibleCustomers = search ? customers.filter((customer) => customerMatchesSearch(customer, search)) : customers

    return (
        <div className={pageStyles.wrapper}>
            <Header />
            <main className={pageStyles.container}>
                <PageIntro
                    eyebrow="Carnet atelier"
                    title="Clients"
                    description="Retrouvez chaque joueur, ses coordonnées, ses poses et ce qu’il reste à encaisser."
                />

                <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
                    <label htmlFor="clients-search" className="sr-only">Rechercher un client</label>
                    <Input id="clients-search" name="search" defaultValue={search} placeholder="Prénom ou nom…" className="sm:max-w-sm" />
                    <Button type="submit" variant="outline">Rechercher</Button>
                </form>

                <div className={pageStyles.sectionHeader}>
                    <h2 className={pageStyles.sectionTitle}>Carnet</h2>
                    <span className={pageStyles.countBadge}>{visibleCustomers.length}</span>
                </div>

                {visibleCustomers.length === 0 ? (
                    <div className={pageStyles.emptyState}>
                        <p className="font-display text-2xl font-bold uppercase text-ink dark:text-white">{search ? 'Aucun client trouvé' : 'Aucun client'}</p>
                        <p className="mt-2">{search ? 'Vérifiez l’orthographe ou effacez la recherche.' : 'Un client est créé à sa première pose, depuis le dashboard.'}</p>
                    </div>
                ) : (
                    <ul className="divide-y divide-line border border-line bg-surface">
                        {visibleCustomers.map((customer) => {
                            const stats = activityByCustomer.get(customer.id)
                            const due = unpaidByCustomer.get(customer.id) ?? 0
                            const jobCount = stats?._count._all ?? 0
                            return (
                                <li key={customer.id}>
                                    <Link href={`/clients/${customer.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-acid/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid sm:flex-row sm:items-center sm:justify-between">
                                        <span>
                                            <span className="font-display text-xl font-bold uppercase tracking-tight text-ink dark:text-white">{customerDisplayName(customer)}</span>
                                            <span className="ml-2 text-xs text-muted">{[customer.sport, customer.phone].filter(Boolean).join(' · ')}</span>
                                        </span>
                                        <span className="flex gap-4 text-xs text-muted tabular-nums">
                                            <span>{jobCount} pose{jobCount > 1 ? 's' : ''}</span>
                                            {stats?._max.createdAt && <span>Dernière : {stats._max.createdAt.toLocaleDateString('fr-FR')}</span>}
                                            {due > 0 && <span className="font-bold text-orange-700 dark:text-orange-400">Reste dû : {formatEuros(due)}</span>}
                                        </span>
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </main>
        </div>
    )
}

