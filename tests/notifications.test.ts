import assert from 'node:assert/strict'
import test from 'node:test'

import { sendMail } from '../lib/mailer.ts'
import { linkRequestEmail, racketReadyEmail, stringingDecisionEmail, stringingRequestEmail } from '../lib/notifications.ts'
import { DEFAULT_READY_MESSAGE, parseReadyMessage, renderReadyMessage } from '../lib/ready-message.ts'
import { generateReferenceCode } from '../lib/stringer-reference.ts'
import { formatUserReference, parseUserReference } from '../lib/domain.ts'

test('a stringer reference is the username followed by a 4-digit code', () => {
    for (let i = 0; i < 50; i += 1) assert.match(generateReferenceCode(), /^[1-9]\d{3}$/)
    assert.equal(formatUserReference({ username: 'tom', referenceCode: '4821' }), 'tom#4821')
    assert.equal(formatUserReference({ username: 'tom', referenceCode: null }), null)
})

test('a typed reference is read back, ignoring case and spaces, and must end with 4 digits', () => {
    assert.deepEqual(parseUserReference('  Tom#4821 '), { username: 'tom', referenceCode: '4821' })
    assert.equal(parseUserReference('tom#48'), null)
    assert.equal(parseUserReference('tom4821'), null)
    assert.equal(parseUserReference(null), null)
})

test('the ready e-mail names the racket, the stringing and what is left to pay', () => {
    const job = { template: null, customerFirstName: 'Léa', racketBrand: 'Yonex', racketModel: 'Astrox 88D', stringName: 'Yonex BG65', tension: '11', dueCents: 1800, atelierName: 'tom', canReply: true }
    const { subject, text } = racketReadyEmail(job)

    assert.equal(subject, 'Votre raquette est prête')
    assert.match(text, /^Bonjour Léa,/)
    assert.match(text, /Votre raquette Yonex Astrox 88D est prête \(Yonex BG65, 11 kg\)\./)
    assert.match(text, /Le règlement de 18,00\s€ pourra se faire à ce moment-là\./)
    assert.match(racketReadyEmail({ ...job, dueCents: 0 }).text, /Tout est déjà réglé/)
    assert.match(text, /Répondez simplement à cet e-mail/)
    assert.doesNotMatch(racketReadyEmail({ ...job, canReply: false }).text, /Répondez/)
})

test('the WhatsApp message is polite, uses vous and comes from the stringer', () => {
    const text = renderReadyMessage(null, { customerFirstName: 'Léa', racketBrand: 'Non renseignée', racketModel: null, stringName: 'Bobine du joueur', crossStringName: 'Babolat RPM', tension: '24/23', dueCents: 0, atelierName: 'tom' })
    assert.match(text, /^Bonjour Léa,\n\nJ’espère que vous allez bien\./)
    assert.match(text, /Votre raquette est prête \(votre cordage \/ Babolat RPM, 24\/23 kg\)\./)
    assert.match(text, /à bientôt,\ntom$/)
    assert.doesNotMatch(text, /\b(ta|ton|tes|tu)\b/)
})

test('a stringer writes their own message with fields between braces', () => {
    const job = { customerFirstName: 'Léa', racketBrand: 'Yonex', racketModel: 'Astrox', stringName: 'BG65', tension: '11', dueCents: 1800, atelierName: 'tom' }
    const template = 'Bonjour {Prenom}, votre raquette { raquette } est prête. Le montant à régler est de {montant}. À bientôt !'
    assert.match(renderReadyMessage(template, job), /^Bonjour Léa, votre raquette Yonex Astrox est prête\. Le montant à régler est de 18,00\s€\. À bientôt !$/)
    assert.equal(renderReadyMessage(template, { ...job, dueCents: 0 }), 'Bonjour Léa, votre raquette Yonex Astrox est prête. Tout est déjà réglé, vous n’avez rien à prévoir. À bientôt !')
    assert.equal(renderReadyMessage('Bonjour {prénom}, votre {raquette} vous attend.', { ...job, racketBrand: 'Non renseignée', racketModel: null }), 'Bonjour Léa, votre vous attend.')
})

test('a message is checked before it is saved, and empty means the default text', () => {
    assert.deepEqual(parseReadyMessage(' Bonjour {prénom} \r\n'), { ok: true, data: 'Bonjour {prénom}' })
    for (const value of ['', '   ', null, DEFAULT_READY_MESSAGE]) assert.deepEqual(parseReadyMessage(value), { ok: true, data: null })
    const unknown = parseReadyMessage('Bonjour {pseudo}')
    assert.match(unknown.ok ? '' : unknown.error, /^\{pseudo\} n’existe pas/)
    assert.deepEqual(parseReadyMessage('Bonjour {prénom'), { ok: false, error: 'Il manque une accolade : écrivez par exemple {prénom}.' })
    assert.equal(parseReadyMessage('x'.repeat(1001)).ok, false)
})

test('without Brevo credentials no e-mail is sent', async () => {
    const saved = { key: process.env.BREVO_API_KEY, from: process.env.MAIL_FROM }
    delete process.env.BREVO_API_KEY
    delete process.env.MAIL_FROM
    const originalInfo = console.info
    console.info = () => {}
    try {
        assert.equal(await sendMail({ to: 'lea@example.com', subject: 'Test', text: 'Bonjour', senderName: 'tom' }), false)
    } finally {
        console.info = originalInfo
        if (saved.key !== undefined) process.env.BREVO_API_KEY = saved.key
        if (saved.from !== undefined) process.env.MAIL_FROM = saved.from
    }
})

test('with Brevo credentials the e-mail goes to the transactional API with a reply-to the stringer', async () => {
    const saved = { key: process.env.BREVO_API_KEY, from: process.env.MAIL_FROM, fetch: globalThis.fetch }
    process.env.BREVO_API_KEY = 'cle-test'
    process.env.MAIL_FROM = 'notifications@gestion-cordage.com'
    let request: { url: string; init: RequestInit } | null = null
    globalThis.fetch = (async (url: string, init: RequestInit) => {
        request = { url, init }
        return new Response('{}', { status: 201 })
    }) as typeof fetch
    try {
        const sent = await sendMail({ to: 'lea@example.com', subject: 'Votre raquette est prête', text: 'Bonjour', senderName: 'tom', replyTo: 'tom@atelier.fr' })
        assert.equal(sent, true)
        assert.ok(request)
        const { url, init } = request as { url: string; init: RequestInit }
        assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
        assert.equal((init.headers as Record<string, string>)['api-key'], 'cle-test')
        assert.deepEqual(JSON.parse(String(init.body)), {
            sender: { email: 'notifications@gestion-cordage.com', name: 'tom' },
            to: [{ email: 'lea@example.com' }],
            replyTo: { email: 'tom@atelier.fr' },
            subject: 'Votre raquette est prête',
            textContent: 'Bonjour',
        })
    } finally {
        globalThis.fetch = saved.fetch
        if (saved.key === undefined) delete process.env.BREVO_API_KEY
        else process.env.BREVO_API_KEY = saved.key
        if (saved.from === undefined) delete process.env.MAIL_FROM
        else process.env.MAIL_FROM = saved.from
    }
})

test('request e-mails tell each side what happened and where to answer', () => {
    const request = stringingRequestEmail({ playerName: 'Léa Martin', racket: 'Yonex Astrox', stringLabel: 'BG65', tension: '11', message: 'Pour samedi', appUrl: 'https://gestion-cordage.com' })
    assert.equal(request.subject, 'Nouvelle demande de cordage')
    assert.match(request.text, /Léa Martin vous demande de corder sa raquette Yonex Astrox \(BG65, 11 kg\)\./)
    assert.match(request.text, /« Pour samedi »/)
    assert.match(request.text, /https:\/\/gestion-cordage\.com\/demandes/)

    assert.match(stringingDecisionEmail({ firstName: 'Léa', racket: 'Yonex', accepted: true, stringerName: 'tom' }).subject, /acceptée/)
    assert.match(stringingDecisionEmail({ firstName: 'Léa', racket: 'Yonex', accepted: false, stringerName: 'tom' }).text, /ne peut pas prendre votre raquette Yonex/)

    assert.match(linkRequestEmail({ fromName: 'Léa', toStringer: true, appUrl: 'https://x.fr' }).text, /Léa souhaite lier son compte client/)
    assert.match(linkRequestEmail({ fromName: 'tom', toStringer: false, appUrl: 'https://x.fr' }).text, /https:\/\/x\.fr\/player/)
})
