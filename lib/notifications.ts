import { formatEuros } from './domain.ts'

export function racketReadyEmail(job: {
    customerFirstName: string
    racketBrand: string
    racketModel: string | null
    stringName: string | null
    tension: string
    price: number
    isPaid: boolean
    atelierName: string
    canReply: boolean
}): { subject: string; text: string } {
    const racket = [job.racketBrand, job.racketModel].filter(Boolean).join(' ')
    const stringName = job.stringName === 'Bobine du joueur' ? 'votre cordage' : job.stringName
    const stringing = [stringName, `${job.tension} kg`].filter(Boolean).join(', ')

    return {
        subject: 'Votre raquette est prête',
        text: [
            `Bonjour ${job.customerFirstName},`,
            '',
            `Votre raquette ${racket} est prête (${stringing}).`,
            job.isPaid ? 'Elle est déjà réglée.' : `Montant à régler : ${formatEuros(job.price)}.`,
            '',
            ...(job.canReply ? ['Répondez à cet e-mail pour convenir du moment où la récupérer.', ''] : []),
            'À bientôt,',
            `${job.atelierName} — via Cordage`,
        ].join('\n'),
    }
}
