'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Input } from '@/components/input'
import { Button } from '@/components/button'
import { AuthShell } from '@/components/auth-shell'
import { CredentialForm } from '@/components/credential-form'
import { roleTabStyle } from '@/lib/styles'
import type { AccountRole } from '@/app/login/LoginPage'

export default function RegisterPage({ role }: { role: AccountRole }) {
    const [username, setUsername] = useState('')
    const [firstName, setFirstName] = useState('')
    const [lastName, setLastName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const router = useRouter()

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        setError('')
        if (password !== confirmPassword) return setError('Les mots de passe ne correspondent pas.')
        if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.')
        if (username.trim().length < 3) return setError('Le nom d’utilisateur doit contenir au moins 3 caractères.')

        setLoading(true)
        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, role, firstName, lastName }),
            })
            const data = await response.json()
            if (!response.ok) return setError(data.error || 'La création du compte a échoué.')
            router.push(`/login?role=${role}&registered=true`)
        } catch {
            setError('La création du compte a échoué. Réessayez.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <AuthShell {...(role === 'player'
            ? { eyebrow: 'Nouveau client', title: 'Suivez vos raquettes.', description: 'Créez votre espace client, liez-le à votre cordeur et demandez vos cordages en ligne.' }
            : { eyebrow: 'Nouvel atelier', title: 'Préparer le terrain.', description: 'Créez votre espace cordeur. Vos clients, vos bobines et votre activité resteront séparés des autres ateliers.' })}>
            <div className="mb-6 grid grid-cols-2 border border-line text-sm font-semibold">
                <Link href="/register?role=stringer" aria-current={role === 'stringer' ? 'page' : undefined} className={roleTabStyle(role === 'stringer')}>Cordeur</Link>
                <Link href="/register?role=player" aria-current={role === 'player' ? 'page' : undefined} className={roleTabStyle(role === 'player')}>Client</Link>
            </div>
            <CredentialForm onSubmit={handleSubmit}>
                {role === 'player' && (
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                            <label htmlFor="register-first-name" className="mb-2 block text-sm font-semibold">Prénom</label>
                            <Input id="register-first-name" name="firstName" autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} required maxLength={80} />
                        </div>
                        <div>
                            <label htmlFor="register-last-name" className="mb-2 block text-sm font-semibold">Nom</label>
                            <Input id="register-last-name" name="lastName" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength={80} />
                        </div>
                    </div>
                )}
                <div>
                    <label htmlFor="register-username" className="mb-2 block text-sm font-semibold">Nom d’utilisateur</label>
                    <div className="relative">
                        <UserRound className="absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
                        <Input id="register-username" name="username" autoComplete="nickname" value={username} onChange={(event) => setUsername(event.target.value)} placeholder={role === 'player' ? 'Votre identifiant' : 'Nom de l’atelier ou identifiant'} className="pl-10" required minLength={3} maxLength={50} />
                    </div>
                </div>
                <div>
                    <label htmlFor="register-email" className="mb-2 block text-sm font-semibold">Adresse e-mail</label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
                        <Input id="register-email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={role === 'player' ? 'vous@exemple.fr' : 'contact@atelier.fr'} className="pl-10" required maxLength={254} />
                    </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                        <label htmlFor="register-password" className="mb-2 block text-sm font-semibold">Mot de passe</label>
                        <div className="relative">
                            <LockKeyhole className="absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
                            <Input id="register-password" name="password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 caractères min." className="pl-10" required minLength={8} maxLength={128} />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="register-password-confirmation" className="mb-2 block text-sm font-semibold">Confirmation</label>
                        <Input id="register-password-confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Même mot de passe" required minLength={8} maxLength={128} />
                    </div>
                </div>

                {error && <div role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

                <Button type="submit" disabled={loading} size="lg" className="group w-full justify-between">
                    {loading ? 'Création en cours…' : role === 'player' ? 'Créer mon espace client' : 'Créer mon atelier'}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>
                <p className="text-center text-sm text-muted">
                    Déjà équipé ?{' '}
                    <Link href={`/login?role=${role}`} className="font-semibold text-ink underline decoration-acid decoration-2 underline-offset-4 dark:text-white">Se connecter</Link>
                </p>
            </CredentialForm>
        </AuthShell>
    )
}
