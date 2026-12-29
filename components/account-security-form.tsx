'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { KeyRound, Trash2 } from 'lucide-react'
import { changePassword, deleteAccount } from '@/app/(atelier)/settings/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { Input } from '@/components/input'
import { onFormSubmit } from '@/lib/utils'

const labelStyle = 'block text-sm font-semibold text-ink dark:text-white'
const alertStyle = 'border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300'
const successStyle = 'border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white'

export function AccountSecurityForm({ isPlayer = false }: { isPlayer?: boolean }) {
    const router = useRouter()
    const [passwordError, setPasswordError] = useState('')
    const [passwordSuccess, setPasswordSuccess] = useState('')
    const [deleteError, setDeleteError] = useState('')
    const [pending, setPending] = useState<'password' | 'delete' | null>(null)

    const handlePasswordChange = async (formData: FormData, form: HTMLFormElement) => {
        setPasswordError('')
        setPasswordSuccess('')
        setPending('password')
        try {
            const result = await changePassword(formData)
            if (result.ok) {
                form.reset()
                setPasswordSuccess('Mot de passe modifié. Vos autres appareils sont déconnectés.')
            } else setPasswordError(result.error)
        } catch {
            setPasswordError('Impossible de modifier le mot de passe. Réessayez.')
        } finally {
            setPending(null)
        }
    }

    const handleDelete = async (formData: FormData) => {
        if (!confirm(isPlayer ? 'Supprimer définitivement votre compte client ? Cette action est irréversible.' : 'Supprimer définitivement votre compte, vos clients, vos poses et votre stock ? Cette action est irréversible.')) return
        setDeleteError('')
        setPending('delete')
        try {
            const result = await deleteAccount(formData)
            if (!result.ok) {
                setDeleteError(result.error)
                return
            }
            await signOut({ redirect: false })
            router.replace('/')
            router.refresh()
        } catch {
            setDeleteError('Suppression impossible. Réessayez.')
        } finally {
            setPending(null)
        }
    }

    return (
        <section className="motion-enter-delayed space-y-6 lg:col-span-2">
            <Card className="sport-panel">
                <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                    <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                        <KeyRound className="h-5 w-5 text-acid-soft" aria-hidden="true" />
                        Mot de passe
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-5 sm:p-6">
                    <form onSubmit={onFormSubmit(handlePasswordChange)} className="grid gap-5 md:grid-cols-3">
                        <div className="space-y-2">
                            <label htmlFor="current-password" className={labelStyle}>Mot de passe actuel</label>
                            <Input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="new-password" className={labelStyle}>Nouveau mot de passe</label>
                            <Input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="confirm-password" className={labelStyle}>Confirmer</label>
                            <Input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
                        </div>
                        <div className="space-y-3 md:col-span-3">
                            <p className="text-sm text-muted">Changer le mot de passe déconnecte vos autres appareils.</p>
                            {passwordError && <p role="alert" className={alertStyle}>{passwordError}</p>}
                            {passwordSuccess && <p role="status" className={successStyle}>{passwordSuccess}</p>}
                            <Button type="submit" disabled={pending !== null} className="w-full sm:w-auto">
                                {pending === 'password' ? 'Modification…' : 'Modifier le mot de passe'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card className="border-red-500/40">
                <CardContent className="space-y-4 p-5 sm:p-6">
                    <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight text-red-700 dark:text-red-300">
                        <Trash2 className="h-5 w-5" aria-hidden="true" />
                        Supprimer le compte
                    </h2>
                    <p className="text-sm text-muted">{isPlayer
                        ? 'Supprime votre compte client et le délie de vos cordeurs. Vos cordeurs gardent l’historique de leurs poses.'
                        : 'Supprime votre compte et toutes ses données : clients, poses, stock et marques. Exportez vos poses depuis Stats avant si vous voulez les garder.'}</p>
                    <form onSubmit={onFormSubmit(handleDelete)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1 space-y-2">
                            <label htmlFor="delete-password" className={labelStyle}>Mot de passe</label>
                            <Input id="delete-password" name="password" type="password" autoComplete="current-password" required />
                        </div>
                        <Button type="submit" variant="destructive" disabled={pending !== null}>
                            {pending === 'delete' ? 'Suppression…' : 'Supprimer définitivement'}
                        </Button>
                    </form>
                    {deleteError && <p role="alert" className={alertStyle}>{deleteError}</p>}
                </CardContent>
            </Card>
        </section>
    )
}
