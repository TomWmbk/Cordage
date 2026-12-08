import { Header } from '@/components/header'
import { getCurrentUser } from '@/lib/auth'
import { pageStyles } from '@/lib/styles'

export default async function AtelierLayout({ children }: { children: React.ReactNode }) {
    const { username, role } = await getCurrentUser()

    return (
        <div className={pageStyles.wrapper}>
            <Header username={username} isPlayer={role === 'player'} />
            {children}
        </div>
    )
}
