import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'

import { sendMail } from '../lib/mailer.ts'
import { racketReadyEmail } from '../lib/notifications.ts'
import { FixedWindowRateLimiter, clientIdentifier } from '../lib/rate-limit.ts'
import { matchingCustomers, parseCustomerInput, parseJobInput } from '../lib/domain.ts'

function formData(values: Record<string, string>): FormData {
    const data = new FormData()
    Object.entries(values).forEach(([key, value]) => data.set(key, value))
    return data
}

const job = { firstName: 'Thomas', sport: 'Tennis', racketBrand: 'Yonex', stringSource: 'player' }

test('CA4 tension accepts mains/crosses in either order and a decimal comma', () => {
    for (const [tension, normalized] of [['24', '24'], ['24/23', '24/23'], ['23/24', '23/24'], ['24,5', '24.5'], ['50', '50'], [' 22 ', '22']]) {
        const result = parseJobInput(formData({ ...job, tension }))
        assert.equal(result.ok && result.data.tension, normalized, tension)
    }
})

test('CA4 tension refuses empty, non-numeric and out-of-range values', () => {
    for (const tension of ['', '   ', 'abc', '99/1', '24/99', '0', '51', '50.5', '24/', '/24', '24/23/22', '-5']) {
        assert.deepEqual(parseJobInput(formData({ ...job, tension })), { ok: false, error: 'Tension invalide' }, tension)
    }
})

test('CA1 an empty or absent customerId means no selection, a malformed one is refused', () => {
    for (const customerId of ['', '   ']) {
        const result = parseJobInput(formData({ ...job, tension: '24', customerId }))
        assert.equal(result.ok && result.data.customerId, null, JSON.stringify(customerId))
    }
    for (const customerId of ['0', '1.5', '-3']) {
        assert.deepEqual(parseJobInput(formData({ ...job, tension: '24', customerId })), { ok: false, error: 'Client invalide' }, customerId)
    }
    assert.deepEqual(parseJobInput(formData({ ...job, tension: '24', lastName: 'x'.repeat(81) })), { ok: false, error: 'Nom invalide' })
})

test('CA1 a typed last name never matches a homonym without last name', () => {
    const customers = [{ id: 1, firstName: 'Thomas', lastName: null }, { id: 2, firstName: 'thomas', lastName: 'Müller' }]
    assert.deepEqual(matchingCustomers(customers, 'THOMAS', 'muller').map((c) => c.id), [2])
    assert.deepEqual(matchingCustomers(customers, 'Thomas', 'Petit').map((c) => c.id), [1])
    assert.equal(matchingCustomers(customers, ' Thomas ', null).length, 2)
})

test('CA6 the client address is the last X-Forwarded-For entry, trimmed', () => {
    assert.equal(clientIdentifier(new Headers({ 'x-forwarded-for': '198.51.100.9' })), '198.51.100.9')
    assert.equal(clientIdentifier(new Headers({ 'x-forwarded-for': 'falsifiee, 10.0.0.1 ,  203.0.113.4  ' })), '203.0.113.4')
    assert.equal(clientIdentifier(new Headers({ 'x-forwarded-for': '', 'x-real-ip': '198.51.100.2' })), '198.51.100.2')
    assert.equal(clientIdentifier(new Headers()), 'unknown-client')
})

test('CA6 spoofing the first X-Forwarded-For entry does not bypass the limit', () => {
    const limiter = new FixedWindowRateLimiter(3, 60_000)
    const results = [1, 2, 3, 4].map((i) =>
        limiter.check(clientIdentifier(new Headers({ 'x-forwarded-for': `203.0.113.${i}, 10.0.0.60` })), 1_000).allowed,
    )
    assert.deepEqual(results, [true, true, true, false])
})

test('CA6 a full limiter evicts the oldest client only, and expired buckets are pruned first', () => {
    const limiter = new FixedWindowRateLimiter(1, 60_000, 2)
    limiter.check('a', 0)
    limiter.check('b', 1_000)
    assert.equal(limiter.check('c', 2_000).allowed, true)
    assert.equal(limiter.check('b', 2_000).allowed, false, 'b is kept')
    assert.equal(limiter.check('a', 2_000).allowed, true, 'a was the one forgotten')

    const pruning = new FixedWindowRateLimiter(1, 1_000, 2)
    pruning.check('x', 0)
    pruning.check('y', 500)
    assert.equal(pruning.check('z', 1_200).allowed, true)
    assert.equal(pruning.check('y', 1_200).allowed, false, 'y survives: only the expired x was dropped')
})

test('CA7 customer details trim text, lower-case e-mail and reject bad sport or first name', () => {
    assert.deepEqual(parseCustomerInput(formData({ firstName: '   ', sport: 'Tennis' })), { ok: false, error: 'Prénom invalide' })
    assert.deepEqual(parseCustomerInput(formData({ firstName: 'Léa', sport: 'Padel' })), { ok: false, error: 'Sport invalide' })
    assert.deepEqual(parseCustomerInput(formData({ firstName: 'Léa', phone: '12345', sport: 'Tennis' })), { ok: false, error: 'Numéro de téléphone invalide' })
    assert.deepEqual(parseCustomerInput(formData({ firstName: 'Léa', email: 'lea@exemple', sport: 'Tennis' })), { ok: false, error: 'Adresse e-mail invalide' })
    const valid = parseCustomerInput(formData({ firstName: 'Léa', phone: '+33 (0)6.12.34.56.78', email: ' Lea.Petit@Club.FR ', sport: 'Squash' }))
    assert.equal(valid.ok && valid.data.email, 'lea.petit@club.fr')
    assert.equal(valid.ok && valid.data.phone, '+33 (0)6.12.34.56.78')
})

const migrationsDir = new URL('../prisma/migrations/', import.meta.url)
const migrations = readdirSync(migrationsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()

type SqliteDatabase = { exec(sql: string): void; prepare(sql: string): { all(): unknown[]; get(): object }; close(): void }

test('CA7/CA9 the new migrations run on a filled database and give every stringer a code', async () => {
    // Spécificateur non littéral : les @types/node du projet ne déclarent pas encore node:sqlite.
    const sqliteModule = 'node:sqlite'
    const { DatabaseSync } = await import(sqliteModule) as { DatabaseSync: new (path: string) => SqliteDatabase }
    const db = new DatabaseSync(':memory:')
    const now = Date.now()
    for (const name of migrations) {
        if (name === '20261229120000_reels_in_metres_job_sport') {
            db.exec(`INSERT INTO "Customer" (id, userId, firstName, sport) VALUES (8, 1, 'Marc', 'Badminton')`)
            db.exec(`INSERT INTO "StringReference" (id, userId, brand, model, price, updatedAt) VALUES (1, 1, 'Yonex', 'BG65', 8, ${now}), (2, 1, 'Luxilon', 'Alu', 10, ${now})`)
            db.exec(`INSERT INTO "ReelPurchase" (id, stringReferenceId, purchaseCents, capacity, remaining) VALUES (1, 1, 6000, 20, 7), (2, 2, 9000, 18, 18)`)
            db.exec(`INSERT INTO "RacketJob" (id, userId, customerId, tension, price, isDone, stringReferenceId, reelPurchaseId) VALUES (4, 1, 8, '11', 18, true, 1, 1)`)
        }
        if (name === '20261201120000_customer_contact_drop_balance_passkey') {
            db.exec(`INSERT INTO "User" (id, username, password, role) VALUES (1, 'alice', 'x', 'stringer'), (2, 'bob', 'x', 'stringer')`)
            db.exec(`INSERT INTO "Customer" (id, userId, firstName, sport, defaultTension, balance, createdAt) VALUES (7, 1, 'Léa', 'Tennis', '24/23', 18, ${now})`)
            db.exec(`INSERT INTO "RacketJob" (id, userId, customerId, tension, racketBrand, price, createdAt) VALUES (3, 1, 7, '24', 'Yonex', 18, ${now})`)
        }
        db.exec(readFileSync(new URL(`${name}/migration.sql`, migrationsDir), 'utf8'))
    }

    const users = db.prepare('SELECT username, referenceCode FROM "User" ORDER BY id').all() as { username: string; referenceCode: string }[]
    assert.equal(users.length, 2)
    for (const user of users) assert.match(user.referenceCode, /^[1-9]\d{3}$/, user.username)

    assert.deepEqual({ ...db.prepare('SELECT id, userId, firstName, lastName, email, defaultTension FROM "Customer"').get() }, { id: 7, userId: 1, firstName: 'Léa', lastName: null, email: null, defaultTension: '24/23' })
    assert.deepEqual({ ...db.prepare('SELECT id, customerId, readyNotifiedAt FROM "RacketJob"').get() }, { id: 3, customerId: 7, readyNotifiedAt: null })

    // Bobines converties en mètres : même nombre de poses, à la longueur du sport.
    assert.deepEqual(db.prepare('SELECT id, lengthCm, remainingCm FROM "ReelPurchase" ORDER BY id').all().map((row) => ({ ...row as object })), [
        { id: 1, lengthCm: 20_000, remainingCm: 7_000 },
        { id: 2, lengthCm: 21_600, remainingCm: 21_600 },
    ])
    assert.deepEqual(db.prepare('SELECT id, sport, reelCm FROM "RacketJob" ORDER BY id').all().map((row) => ({ ...row as object })), [
        { id: 3, sport: 'Tennis', reelCm: null },
        { id: 4, sport: 'Badminton', reelCm: 1_000 },
    ])
    assert.deepEqual(db.prepare('SELECT sport FROM "StringReference" ORDER BY id').all().map((row) => (row as { sport: string | null }).sport), ['Badminton', null])
    assert.throws(() => db.exec('UPDATE "ReelPurchase" SET "remainingCm" = "lengthCm" + 1'), /CHECK/)
    db.close()
})

test('CA10 the ready e-mail stays readable without model or string name', () => {
    const { text } = racketReadyEmail({ template: null, customerFirstName: 'Marc', racketBrand: 'Head', racketModel: null, stringName: null, tension: '24/23', dueCents: 0, atelierName: 'tom', canReply: true })
    assert.match(text, /Votre raquette Head est prête \(cordage de l’atelier, 24\/23 kg\)\./)
    assert.match(text, /Tout est déjà réglé/)
})

async function withBrevo(fetchImpl: typeof fetch, run: () => Promise<void>) {
    const saved = { key: process.env.BREVO_API_KEY, from: process.env.MAIL_FROM, fetch: globalThis.fetch, error: console.error }
    process.env.BREVO_API_KEY = 'cle-test'
    process.env.MAIL_FROM = 'notifications@example.com'
    globalThis.fetch = fetchImpl
    console.error = () => {}
    try {
        await run()
    } finally {
        globalThis.fetch = saved.fetch
        console.error = saved.error
        if (saved.key === undefined) delete process.env.BREVO_API_KEY
        else process.env.BREVO_API_KEY = saved.key
        if (saved.from === undefined) delete process.env.MAIL_FROM
        else process.env.MAIL_FROM = saved.from
    }
}

const mail = { to: 'lea@example.com', subject: 'Votre raquette est prête', text: 'Bonjour', senderName: 'tom' }

test('CA10 an e-mail refused by Brevo or lost on the network reports a failure', async () => {
    await withBrevo((async () => new Response('{}', { status: 401 })) as typeof fetch, async () => {
        assert.equal(await sendMail(mail), false)
    })
    await withBrevo((async () => { throw new TypeError('fetch failed') }) as typeof fetch, async () => {
        assert.equal(await sendMail(mail), false)
    })
})

test('CA10 a key without sender address sends nothing', async () => {
    const saved = { key: process.env.BREVO_API_KEY, from: process.env.MAIL_FROM, fetch: globalThis.fetch, info: console.info }
    process.env.BREVO_API_KEY = 'cle-test'
    delete process.env.MAIL_FROM
    let called = false
    globalThis.fetch = (async () => { called = true; return new Response('{}') }) as typeof fetch
    console.info = () => {}
    try {
        assert.equal(await sendMail(mail), false)
        assert.equal(called, false)
    } finally {
        globalThis.fetch = saved.fetch
        console.info = saved.info
        if (saved.key === undefined) delete process.env.BREVO_API_KEY
        else process.env.BREVO_API_KEY = saved.key
        if (saved.from !== undefined) process.env.MAIL_FROM = saved.from
    }
})

test('CA11 the workflow checks every PR and push, and deploys only main after the checks', () => {
    const yaml = createRequire(import.meta.url)('js-yaml') as { load: (text: string) => unknown }
    const workflow = yaml.load(readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')) as {
        on: Record<string, unknown>
        jobs: Record<string, { needs?: string; if?: string; steps: { run?: string }[] }>
    }
    assert.ok('pull_request' in workflow.on)
    assert.deepEqual(workflow.on.push, { branches: ['main'] })
    const checks = workflow.jobs.check.steps.map((step) => step.run).filter(Boolean)
    for (const command of ['npm test', 'npm run lint', 'npx tsc --noEmit', 'npm run build']) assert.ok(checks.includes(command), command)
    assert.equal(workflow.jobs.check.if, undefined)
    assert.equal(workflow.jobs.deploy.needs, 'check')
    assert.equal(workflow.jobs.deploy.if, "github.event_name == 'push' && github.ref == 'refs/heads/main'")
    const deploy = (workflow.jobs.deploy.steps[0] as { with?: { script: string } }).with?.script ?? ''
    assert.ok(deploy.includes('sh scripts/backup-db.sh') && deploy.indexOf('sh scripts/backup-db.sh') < deploy.indexOf('up -d --build'), 'the database is saved before the migration')
})

test('CA12 the backup script is valid POSIX shell and uses VACUUM INTO with rotation', () => {
    const script = new URL('../scripts/backup-db.sh', import.meta.url)
    execFileSync('sh', ['-n', script.pathname])
    const text = readFileSync(script, 'utf8')
    assert.match(text, /VACUUM INTO/)
    assert.match(text, /-mtime \+"\$keep_days" -delete/)
    assert.match(text, /^set -eu$/m)
})
