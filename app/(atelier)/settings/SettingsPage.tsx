import { PageIntro } from '@/components/page-intro'
import { PricingSettingsForm } from '@/components/pricing-settings-form'
import { ProfileSettingsForm } from '@/components/profile-settings-form'
import { ReadyMessageForm } from '@/components/ready-message-form'
import { StringingLengthsForm } from '@/components/stringing-lengths-form'
import { db } from '@/lib/db'
import { loadLengths } from '@/lib/reel-inventory'
import { requireRole } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'
import { getRacketBrands } from '@/lib/racket-brands'
import { RacketBrandSettings } from '@/components/racket-brand-settings'
import { AccountSecurityForm } from '@/components/account-security-form'
import { formatUserReference } from '@/lib/domain'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
    const { id, username, email, laborPrice, readyMessage, referenceCode } = await requireRole('stringer')
    const [brands, lengths] = await Promise.all([getRacketBrands(id), loadLengths(db, id)])

    return (
        <main className={pageStyles.container}>
            <PageIntro
                eyebrow="Réglages atelier"
                title="Paramètres"
                description="Gérez votre identité d’atelier, votre prix de main-d’œuvre, les longueurs de cordage et la sécurité de votre compte."
            />
            <div className="grid items-start gap-6 lg:grid-cols-2">
                <ProfileSettingsForm username={username} email={email ?? ''} reference={formatUserReference({ username, referenceCode })} />
                <div className="space-y-6">
                    <PricingSettingsForm laborPrice={laborPrice} />
                    <StringingLengthsForm lengths={lengths} />
                </div>
                <ReadyMessageForm template={readyMessage} atelierName={username} />
                <RacketBrandSettings brands={brands} />
                <AccountSecurityForm />
            </div>
        </main>
    )
}
