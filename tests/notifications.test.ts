import assert from 'node:assert/strict'
import test from 'node:test'

import { sendMail } from '../lib/mailer.ts'
import { racketReadyEmail } from '../lib/notifications.ts'
import { formatStringerReference, generateReferenceCode } from '../lib/stringer-reference.ts'

test('a stringer reference is the username followed by a 4-digit code', () => {
    for (let i = 0; i < 50; i += 1) assert.match(generateReferenceCode(), /^[1-9]\d{3}$/)
    assert.equal(formatStringerReference({ username: 'tom', referenceCode: '4821' }), 'tom#4821')
    assert.equal(formatStringerReference({ username: 'tom', referenceCode: null }), null)
})

test('the ready e-mail names the racket, the stringing and what is left to pay', () => {
    const job = { customerFirstName: 'Léa', racketBrand: 'Yonex', racketModel: 'Astrox 88D', stringName: 'Yonex BG65', tension: '11', price: 18, isPaid: false, atelierName: 'tom', canReply: true }
    const { subject, text } = racketReadyEmail(job)

    assert.equal(subject, 'Votre raquette est prête')
    assert.match(text, /^Bonjour Léa,/)
    assert.match(text, /Votre raquette Yonex Astrox 88D est prête \(Yonex BG65, 11 kg\)\./)
    assert.match(text, /Montant à régler : 18,00\s€\./)
    assert.match(racketReadyEmail({ ...job, isPaid: true }).text, /Elle est déjà réglée\./)
    assert.match(text, /Répondez à cet e-mail/)
    assert.doesNotMatch(racketReadyEmail({ ...job, canReply: false }).text, /Répondez/)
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
