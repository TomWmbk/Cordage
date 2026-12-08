import { StockManager } from '@/components/stock-manager'
import { getStringReferences } from '@/app/(atelier)/stock/actions'
import { pageStyles } from '@/lib/styles'
import { PageIntro } from '@/components/page-intro'

export default async function StockPage() {
    const strings = await getStringReferences()

    return (
        <main className={pageStyles.container}>
            <PageIntro eyebrow="Inventaire atelier" title="Mur de bobines" description="Gardez vos références, jauges et prix de cordage prêts pour la prochaine pose." />

            <StockManager initialStrings={strings} />
        </main>
    )
}
