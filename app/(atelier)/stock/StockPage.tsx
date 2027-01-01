import { StockManager } from '@/components/stock-manager'
import { getStringReferences } from '@/app/(atelier)/stock/actions'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { loadLengths } from '@/lib/reel-inventory'
import { pageStyles } from '@/lib/styles'
import { PageIntro } from '@/components/page-intro'

export default async function StockPage() {
    const { id: userId, lowStockPoses } = await requireRole('stringer')
    const [strings, lengths] = await Promise.all([getStringReferences(), loadLengths(db, userId)])

    return (
        <main className={pageStyles.container}>
            <PageIntro eyebrow="Inventaire atelier" title="Mur de bobines" description="Suivez vos bobines au mètre : chaque raquette faite retire la longueur réglée pour son sport." />

            <StockManager initialStrings={strings} lengths={lengths} lowStockPoses={lowStockPoses} />
        </main>
    )
}
