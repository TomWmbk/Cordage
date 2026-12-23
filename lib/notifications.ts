import { formatEuros } from './domain.ts'

export function racketReadyEmail(job: {
    customerFirstName: string
    racketBrand: string
    racketModel: string | null
    stringName: string | null
    crossStringName?: string | null
    tension: string
    price: number
    isPaid: boolean
    atelierName: string
    canReply: boolean
}): { subject: string; text: string } {
    const racket = [job.racketBrand, job.racketModel].filter(Boolean).join(' ')
    const ownString = (name: string | null) => name === 'Bobine du joueur' ? 'votre cordage' : name
    const stringName = job.crossStringName ? `${ownString(job.stringName)} / ${ownString(job.crossStringName)}` : ownString(job.stringName)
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

function signed(lines: string[], senderName: string): string {
    return [...lines, '', 'À bientôt,', `${senderName} — via Cordage`].join('\n')
}

export function stringingRequestEmail(request: {
    playerName: string
    racket: string
    stringLabel: string
    tension: string
    message: string | null
    appUrl: string
}): { subject: string; text: string } {
    return {
        subject: 'Nouvelle demande de cordage',
        text: [
            'Bonjour,',
            '',
            `${request.playerName} vous demande de corder sa raquette ${request.racket} (${request.stringLabel}, ${request.tension} kg).`,
            ...(request.message ? ['', `Son message : « ${request.message} »`] : []),
            '',
            `Acceptez ou refusez-la depuis vos demandes : ${request.appUrl}/demandes`,
            '',
            'Cordage',
        ].join('\n'),
    }
}

export function stringingDecisionEmail(decision: {
    firstName: string
    racket: string
    accepted: boolean
    stringerName: string
}): { subject: string; text: string } {
    return decision.accepted
        ? {
            subject: 'Votre demande de cordage est acceptée',
            text: signed([
                `Bonjour ${decision.firstName},`,
                '',
                `${decision.stringerName} a accepté de corder votre raquette ${decision.racket}.`,
                'Déposez-la dès que possible : vous serez prévenu quand elle sera prête.',
            ], decision.stringerName),
        }
        : {
            subject: 'Votre demande de cordage n’a pas été retenue',
            text: signed([
                `Bonjour ${decision.firstName},`,
                '',
                `${decision.stringerName} ne peut pas prendre votre raquette ${decision.racket} pour le moment.`,
                'Contactez votre cordeur pour en savoir plus.',
            ], decision.stringerName),
        }
}

export function linkRequestEmail(request: {
    fromName: string
    toStringer: boolean
    appUrl: string
}): { subject: string; text: string } {
    return request.toStringer
        ? {
            subject: 'Un client veut se lier à votre atelier',
            text: [
                'Bonjour,',
                '',
                `${request.fromName} souhaite lier son compte client à votre atelier sur Cordage.`,
                `Validez-le depuis vos demandes : ${request.appUrl}/demandes`,
                '',
                'Cordage',
            ].join('\n'),
        }
        : {
            subject: 'Votre cordeur vous invite sur Cordage',
            text: signed([
                'Bonjour,',
                '',
                `${request.fromName} vous invite à lier votre compte client à son atelier pour suivre vos raquettes.`,
                `Acceptez l’invitation depuis votre espace : ${request.appUrl}/player`,
            ], request.fromName),
        }
}
