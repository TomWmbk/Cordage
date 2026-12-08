'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, Trash2, UserRound } from 'lucide-react'
import { deleteCustomer, updateCustomer } from '@/app/(atelier)/clients/actions'
import { Button } from '@/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card'
import { Input } from '@/components/input'
import { SPORTS } from '@/lib/domain'
import { onFormSubmit } from '@/lib/utils'
import { inputStyles } from '@/lib/styles'

type Customer = {
    id: number
    firstName: string
    lastName: string | null
    phone: string | null
    email: string | null
    sport: string
}

const labelStyle = 'block text-sm font-semibold text-ink dark:text-white'

export function CustomerForm({ customer }: { customer: Customer }) {
    const router = useRouter()
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [pending, setPending] = useState(false)

    const handleSubmit = async (formData: FormData) => {
        setError('')
        setSuccess('')
        setPending(true)
        try {
            const result = await updateCustomer(customer.id, formData)
            if (result.ok) setSuccess('Fiche client enregistrée.')
            else setError(result.error)
        } catch {
            setError('Impossible d’enregistrer la fiche. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    const handleDelete = async () => {
        if (!confirm('Supprimer ce client et toutes ses poses ? Cette action est irréversible.')) return
        setError('')
        setPending(true)
        try {
            const result = await deleteCustomer(customer.id)
            if (!result.ok) {
                setError(result.error)
                return
            }
            router.replace('/clients')
        } catch {
            setError('Suppression impossible. Réessayez.')
        } finally {
            setPending(false)
        }
    }

    return (
        <Card className="sport-panel">
            <CardHeader className="border-b border-line bg-ink px-5 py-4 text-white dark:bg-surface-strong">
                <CardTitle as="h2" className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-tight">
                    <UserRound className="h-5 w-5 text-acid" aria-hidden="true" />
                    Fiche client
                </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
                <form onSubmit={onFormSubmit(handleSubmit)} className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-2">
                        <label htmlFor="customer-first-name" className={labelStyle}>Prénom</label>
                        <Input id="customer-first-name" name="firstName" defaultValue={customer.firstName} maxLength={80} autoComplete="off" required />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="customer-last-name" className={labelStyle}>Nom</label>
                        <Input id="customer-last-name" name="lastName" defaultValue={customer.lastName ?? ''} maxLength={80} autoComplete="off" />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="customer-phone" className={labelStyle}>Téléphone</label>
                        <Input id="customer-phone" name="phone" type="tel" inputMode="tel" defaultValue={customer.phone ?? ''} maxLength={30} autoComplete="off" />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="customer-email" className={labelStyle}>E-mail</label>
                        <Input id="customer-email" name="email" type="email" defaultValue={customer.email ?? ''} maxLength={254} autoComplete="off" aria-describedby="customer-email-hint" />
                        <p id="customer-email-hint" className="text-xs text-muted">Le client est prévenu à cette adresse quand sa raquette est prête.</p>
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="customer-sport" className={labelStyle}>Sport</label>
                        <select id="customer-sport" name="sport" defaultValue={customer.sport} required className={inputStyles}>
                            {SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                        </select>
                    </div>
                    <div className="space-y-3 md:col-span-2">
                        {error && <p role="alert" className="border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                        {success && <p role="status" className="border-l-2 border-acid bg-acid/12 px-4 py-3 text-sm text-ink dark:text-white">{success}</p>}
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                            <Button type="button" variant="ghost" disabled={pending} onClick={handleDelete} className="gap-2 text-red-700 dark:text-red-300">
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                Supprimer le client
                            </Button>
                            <Button type="submit" disabled={pending} className="gap-2">
                                <Save className="h-4 w-4" aria-hidden="true" />
                                {pending ? 'Enregistrement…' : 'Enregistrer la fiche'}
                            </Button>
                        </div>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}
