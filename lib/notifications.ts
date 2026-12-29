import { formatEuros } from './domain.ts'

type ReadyJob = {
    customerFirstName: string
    racketBrand: string
    racketModel: string | null
    stringName: string | null
    crossStringName?: string | null
    tension: string
    dueCents: number
    atelierName: string
}

// Même texte pour l'e-mail, WhatsApp sur le site et l'app Android.
function readyLines(job: ReadyJob, closing: string[]) {
    const racket = [job.racketBrand === 'Non renseignée' ? null : job.racketBrand, job.racketModel].filter(Boolean).join(' ')
    const strings = [job.stringName, job.crossStringName].filter(Boolean).map((name) => name === 'Bobine du joueur' ? 'votre cordage' : name)
    const stringing = [strings.join(' / '), `${job.tension} kg`].filter(Boolean).join(', ')

    return [
        `Bonjour ${job.customerFirstName},`,
        '',
        'J’espère que vous allez bien.',
        `Votre raquette${racket ? ` ${racket}` : ''} est prête (${stringing}). Vous pouvez passer la récupérer quand cela vous arrange.`,
        '',
        job.dueCents > 0
            ? `Le règlement de ${formatEuros(job.dueCents / 100)} pourra se faire à ce moment-là.`
            : 'Tout est déjà réglé, vous n’avez rien à prévoir.',
        '',
        ...closing,
    ].join('\n')
}

export function racketReadyEmail({ canReply, ...job }: ReadyJob & { canReply: boolean }): { subject: string; text: string } {
    return {
        subject: 'Votre raquette est prête',
        text: readyLines(job, [
            ...(canReply ? ['Si vous avez une question, répondez simplement à cet e-mail.', ''] : []),
            'Merci de votre confiance et à bientôt,',
            `${job.atelierName} — via Cordage`,
        ]),
    }
}

export function racketReadyMessage(job: ReadyJob): string {
    return readyLines(job, ['Merci de votre confiance et à bientôt,', job.atelierName])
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
