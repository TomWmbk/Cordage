export function toCents(euros: number) {
    return Math.round(euros * 100)
}

export function parseCents(value: FormDataEntryValue | null) {
    if (typeof value !== 'string' || !/^\d{1,6}(?:[.,]\d{1,2})?$/.test(value.trim())) return null
    const cents = toCents(Number(value.trim().replace(',', '.')))
    return cents <= 10_000_000 ? cents : null
}

export type JobPayment = {
    price: number
    isPaid: boolean
    isReturned: boolean
    receivedCents?: number | null
    creditAppliedCents?: number
}

export const paymentSelect = {
    price: true,
    isPaid: true,
    isReturned: true,
    receivedCents: true,
    creditAppliedCents: true,
} as const

export function paymentForJob(job: JobPayment) {
    const priceCents = toCents(job.price)
    const creditCents = job.creditAppliedCents ?? 0
    const receivedCents = job.receivedCents ?? (job.isPaid ? priceCents : 0)
    const settledCents = Math.min(priceCents, receivedCents + creditCents)
    return {
        receivedCents,
        creditCents,
        dueCents: priceCents - settledCents,
        balanceCents: receivedCents - (job.isReturned ? priceCents : settledCents),
    }
}

export function customerBalance(jobs: JobPayment[]) {
    return jobs.reduce((sum, job) => sum + paymentForJob(job).balanceCents, 0)
}

export function customerBalances(jobs: (JobPayment & { customerId: number })[]) {
    const balances = new Map<number, number>()
    for (const job of jobs) {
        balances.set(job.customerId, (balances.get(job.customerId) ?? 0) + paymentForJob(job).balanceCents)
    }
    return balances
}

export function balanceLabel(cents: number) {
    if (cents === 0) return 'Solde à 0 €'
    const amount = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(cents / 100)
    return cents > 0 ? `Crédit ${amount}` : `Dette ${amount}`
}
