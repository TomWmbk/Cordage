import { formatEuros } from './domain.ts'

export const READY_FIELDS = ['prénom', 'raquette', 'cordage', 'tension', 'montant', 'atelier'] as const
type ReadyField = (typeof READY_FIELDS)[number]

export const DEFAULT_READY_MESSAGE = `Bonjour {prénom},

J’espère que vous allez bien.
Votre raquette {raquette} est prête ({cordage}, {tension}). Vous pouvez passer la récupérer quand cela vous arrange.

Le règlement de {montant} pourra se faire à ce moment-là.

Merci de votre confiance et à bientôt,
{atelier}`

export const PAID_SENTENCE = 'Tout est déjà réglé, vous n’avez rien à prévoir.'
const MAX_LENGTH = 1_000

export type ReadyJob = {
    customerFirstName: string
    racketBrand: string
    racketModel: string | null
    stringName: string | null
    crossStringName?: string | null
    tension: string
    dueCents: number
    atelierName: string
}

export const READY_SAMPLE: ReadyJob = {
    customerFirstName: 'Léa', racketBrand: 'Yonex', racketModel: 'Astrox 88', stringName: 'Yonex BG65', tension: '11', dueCents: 1800, atelierName: 'Votre atelier',
}

// {Prenom}, {PRÉNOM} et { prénom } désignent le même champ.
function fieldOf(name: string): ReadyField | undefined {
    const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
    return READY_FIELDS.find((field) => plain(field) === plain(name))
}

// Vide : retour au texte par défaut.
export function parseReadyMessage(value: unknown): { ok: true; data: string | null } | { ok: false; error: string } {
    const text = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
    if (!text || text === DEFAULT_READY_MESSAGE) return { ok: true, data: null }
    if (text.length > MAX_LENGTH) return { ok: false, error: `Le message ne doit pas dépasser ${MAX_LENGTH} caractères` }
    const unknown = [...text.matchAll(/\{([^{}]*)\}/g)].find(([, name]) => !fieldOf(name))
    if (unknown) return { ok: false, error: `${unknown[0]} n’existe pas. Vous pouvez utiliser ${READY_FIELDS.map((field) => `{${field}}`).join(', ')}.` }
    if (/[{}]/.test(text.replace(/\{[^{}]*\}/g, ''))) return { ok: false, error: 'Il manque une accolade : écrivez par exemple {prénom}.' }
    return { ok: true, data: text }
}

export function renderReadyMessage(template: string | null, job: ReadyJob): string {
    const strings = [job.stringName, job.crossStringName].filter(Boolean).map((name) => name === 'Bobine du joueur' ? 'votre cordage' : name)
    const values: Record<ReadyField, string> = {
        'prénom': job.customerFirstName,
        'raquette': [job.racketBrand === 'Non renseignée' ? null : job.racketBrand, job.racketModel].filter(Boolean).join(' '),
        'cordage': strings.join(' / ') || 'cordage de l’atelier',
        'tension': `${job.tension} kg`,
        'montant': formatEuros(job.dueCents / 100),
        'atelier': job.atelierName,
    }
    let text = template ?? DEFAULT_READY_MESSAGE
    // Déjà payée : la phrase qui parle du montant n'a plus de sens.
    if (job.dueCents <= 0) {
        text = text.replace(/([ \t]*)[^.!?\n]*\{\s*montant\s*\}[^.!?\n]*[.!?]?/gi, (sentence) => `${/^[ \t]*/.exec(sentence)![0]}${PAID_SENTENCE}`)
    }
    return text
        .replace(/ ?\{([^{}]*)\}/g, (match, name: string) => {
            const field = fieldOf(name)
            if (!field) return match
            return values[field] && match.startsWith(' ') ? ` ${values[field]}` : values[field]
        })
}
