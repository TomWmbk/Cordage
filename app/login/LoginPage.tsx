'use client'

import { Suspense, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, LockKeyhole, UserRound } from 'lucide-react'
import { Input } from '@/components/input'
import { Button } from '@/components/button'
import { AuthShell } from '@/components/auth-shell'
import { CredentialForm } from '@/components/credential-form'
import { roleTabStyle } from '@/lib/styles'

function LoginForm({ role }: { role: AccountRole }) {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const router = useRouter()
    const searchParams = useSearchParams()

    const [submitted, setSubmitted] = useState(false)
    const success = submitted ? '' : searchParams.get('registered') === 'true'
        ? (role === 'player' ? 'Compte créé. Connectez-vous pour accéder à votre espace.' : 'Compte créé. Votre atelier est prêt.')
        : searchParams.has('expired') ? 'Votre session a expiré ou ce compte n’existe plus. Reconnectez-vous.' : ''

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        setError('')
        setSubmitted(true)
        setLoading(true)

        try {
            const result = await signIn('credentials', { username, password, role, redirect: false })
            if (result?.error === 'RATE_LIMITED') {
                setError('Trop de tentatives. Réessayez dans quelques minutes.')
            } else if (result?.error === 'WRONG_ROLE') {
                setError(role === 'player'
                    ? 'Ce compte est un compte cordeur : connectez-vous dans l’onglet Cordeur.'
                    : 'Ce compte est un compte client : connectez-vous dans l’onglet Client.')
            } else if (result?.error) setError('Identifiant ou mot de passe incorrect.')
            else if (result?.ok) {
                router.replace(role === 'player' ? '/player' : '/dashboard')
                router.refresh()
            }
        } catch {
            setError('La connexion a échoué. Réessayez.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <CredentialForm onSubmit={handleSubmit}>
            <div>
                <label htmlFor="login-username" className="mb-2 block text-sm font-semibold">Nom d’utilisateur ou e-mail</label>
                <div className="relative">
                    <UserRound className="absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
                    <Input id="login-username" name="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Identifiant ou adresse e-mail" className="pl-10" required />
                </div>
            </div>
            <div>
                <label htmlFor="login-password" className="mb-2 block text-sm font-semibold">Mot de passe</label>
                <div className="relative">
                    <LockKeyhole className="absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
                    <Input id="login-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Votre mot de passe" className="pl-10" required />
                </div>
            </div>

            {success && <div role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm">{success}</div>}
            {error && <div role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

            <Button type="submit" disabled={loading} size="lg" className="group w-full justify-between">
                {loading ? 'Connexion en cours…' : role === 'player' ? 'Accéder à mon espace' : 'Entrer dans l’atelier'}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <p className="text-center text-sm text-muted">
                Première utilisation ?{' '}
                <Link href={`/register?role=${role}`} className="font-semibold text-ink underline decoration-acid decoration-2 underline-offset-4 dark:text-white">{role === 'player' ? 'Créer un compte client' : 'Créer un compte cordeur'}</Link>
            </p>
        </CredentialForm>
    )
}

export type AccountRole = 'stringer' | 'player'

export default function LoginPage({ role }: { role: AccountRole }) {
    const copy = role === 'player'
        ? { eyebrow: 'Accès client', title: 'Vos raquettes.', description: 'Suivez vos raquettes chez votre cordeur et demandez votre prochain cordage.' }
        : { eyebrow: 'Accès cordeur', title: 'Reprendre la main.', description: 'Retrouvez les poses en cours, les règlements et votre stock en un coup d’œil.' }

    return (
        <AuthShell {...copy}>
            <div className="mb-6 grid grid-cols-2 border border-line text-sm font-semibold">
                <Link href="/login?role=stringer" aria-current={role === 'stringer' ? 'page' : undefined} className={roleTabStyle(role === 'stringer')}>Cordeur</Link>
                <Link href="/login?role=player" aria-current={role === 'player' ? 'page' : undefined} className={roleTabStyle(role === 'player')}>Client</Link>
            </div>
            <Suspense fallback={<div className="h-72 animate-pulse bg-ink/5" aria-label="Chargement du formulaire" />}>
                <LoginForm role={role} />
            </Suspense>
        </AuthShell>
    )
}
