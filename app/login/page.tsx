import LoginPage from './LoginPage'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
    const { role } = await searchParams
    return <LoginPage role={role === 'player' ? 'player' : 'stringer'} />
}
