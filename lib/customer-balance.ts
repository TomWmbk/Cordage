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
    receivedCents?: number | null
    creditAppliedCents?: number
}

export const paymentSelect = {
    price: true,
    isPaid: true,
    receivedCents: true,
    creditAppliedCents: true,
} as const

// Les plus anciennes poses payées n'ont pas de montant reçu : elles l'ont été au prix, moins le crédit utilisé.
function receivedFor(job: JobPayment) {
    return job.receivedCents ?? (job.isPaid ? Math.max(0, toCents(job.price) - (job.creditAppliedCents ?? 0)) : 0)
}

// La seule règle de calcul des montants, pour le plan de travail, les stats, les clients et l'app.
// Le prix est dû dès que la pose entre au plan de travail. Ce qu'un client a versé en trop sur une raquette règle
// ses autres raquettes : la somme des restes dus est donc toujours égale à son solde.
export function settleJobs<T extends JobPayment & { id: number; customerId: number }>(jobs: T[]) {
    const surplus = new Map<number, number>()
    const lines = jobs.map((job) => {
        const receivedCents = receivedFor(job)
        const balanceCents = receivedCents - toCents(job.price)
        if (balanceCents > 0) surplus.set(job.customerId, (surplus.get(job.customerId) ?? 0) + balanceCents)
        return { job, receivedCents, creditCents: 0, dueCents: Math.max(0, -balanceCents) }
    })
    const cover = (line: (typeof lines)[number], limit: number) => {
        const available = surplus.get(line.job.customerId) ?? 0
        const amount = Math.min(limit, line.dueCents, available)
        line.creditCents += amount
        line.dueCents -= amount
        surplus.set(line.job.customerId, available - amount)
    }
    // D'abord le crédit déjà attribué à une pose, puis les plus anciennes.
    const oldestFirst = [...lines].sort((a, b) => a.job.id - b.job.id)
    for (const line of oldestFirst) cover(line, line.job.creditAppliedCents ?? 0)
    for (const line of oldestFirst) cover(line, line.dueCents)

    return lines.map(({ job, receivedCents, creditCents, dueCents }) => ({ ...job, receivedCents, creditCents, dueCents, isPaid: dueCents === 0 }))
}

export function customerBalance(jobs: JobPayment[]) {
    return jobs.reduce((sum, job) => sum + receivedFor(job) - toCents(job.price), 0)
}

export function customerBalances(jobs: (JobPayment & { customerId: number })[]) {
    const balances = new Map<number, number>()
    for (const job of jobs) {
        balances.set(job.customerId, (balances.get(job.customerId) ?? 0) + receivedFor(job) - toCents(job.price))
    }
    return balances
}

export function balanceLabel(cents: number) {
    if (cents === 0) return 'Solde à 0 €'
    const amount = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(cents / 100)
    return cents > 0 ? `Crédit ${amount}` : `À encaisser ${amount}`
}
