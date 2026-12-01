import RegisterPage from './RegisterPage'

export default async function Page({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
    const { role } = await searchParams
    return <RegisterPage role={role === 'player' ? 'player' : 'stringer'} />
}
