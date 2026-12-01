type Mail = {
    to: string
    subject: string
    text: string
    senderName: string
    replyTo?: string | null
}

// Envoi via l'API transactionnelle de Brevo. Sans clé (développement), l'e-mail est
// affiché dans la console au lieu d'être envoyé.
export async function sendMail(mail: Mail): Promise<boolean> {
    const apiKey = process.env.BREVO_API_KEY
    const from = process.env.MAIL_FROM

    if (!apiKey || !from) {
        if (process.env.NODE_ENV === 'production') console.warn('E-mail non envoyé : BREVO_API_KEY ou MAIL_FROM manquant')
        else console.info(`[e-mail non envoyé en développement] À : ${mail.to}\nObjet : ${mail.subject}\n\n${mail.text}`)
        return false
    }

    try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
                sender: { email: from, name: mail.senderName },
                to: [{ email: mail.to }],
                ...(mail.replyTo ? { replyTo: { email: mail.replyTo } } : {}),
                subject: mail.subject,
                textContent: mail.text,
            }),
            signal: AbortSignal.timeout(8_000),
        })
        if (!response.ok) console.error(`Envoi d'e-mail refusé par Brevo (${response.status})`)
        return response.ok
    } catch (error) {
        console.error('Envoi d’e-mail impossible', error)
        return false
    }
}

// Notification non bloquante : un échec d'envoi n'annule jamais l'action qui l'a déclenchée.
export async function notify(to: string | null | undefined, mail: { subject: string; text: string }, senderName = 'Cordage', replyTo?: string | null) {
    if (to) await sendMail({ to, ...mail, senderName, replyTo })
}

export function appUrl(): string {
    return process.env.NEXTAUTH_URL ?? ''
}
