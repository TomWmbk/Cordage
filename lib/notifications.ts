import { renderReadyMessage, type ReadyJob } from './ready-message.ts'

export function racketReadyEmail({ template, canReply, ...job }: ReadyJob & { template: string | null; canReply: boolean }): { subject: string; text: string } {
    return {
        subject: 'Votre raquette est prête',
        text: [
            renderReadyMessage(template, job),
            '',
            ...(canReply ? ['Une question ? Répondez simplement à cet e-mail.'] : []),
            'Envoyé avec Cordage',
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
