import assert from 'node:assert/strict'
import test from 'node:test'

import {
    calculateJobPrice,
    canToggleJobStatus,
    destinationForRole,
    getJobStatusWhere,
    isJobStatusField,
    loginLookups,
    parseJobInput,
    parsePricingSettingsInput,
    parseProfileSettingsInput,
    parseRegistrationInput,
    parseStringReferenceInput,
    revenueForJob,
} from '../lib/domain.ts'

function formData(values: Record<string, string>): FormData {
    const data = new FormData()
    Object.entries(values).forEach(([key, value]) => data.set(key, value))
    return data
}

test('registration rejects roles outside the public role allowlist', () => {
    const result = parseRegistrationInput({
        username: 'alice',
        email: 'alice@example.com',
        password: 'mot-de-passe-solide',
        role: 'admin',
    })

    assert.deepEqual(result, { ok: false, error: 'Rôle invalide' })
})

test('a client account needs a first name so the stringer can recognise them', () => {
    const base = { username: 'alice', email: 'alice@example.com', password: 'mot-de-passe-solide', role: 'player' }

    assert.deepEqual(parseRegistrationInput(base), { ok: false, error: 'Prénom invalide' })
    assert.deepEqual(parseRegistrationInput({ ...base, firstName: ' Alice ', lastName: '' }), {
        ok: true,
        data: { username: 'alice', email: 'alice@example.com', password: 'mot-de-passe-solide', role: 'player', firstName: 'Alice', lastName: null },
    })
})

test('registration trims and normalizes a valid username', () => {
    const result = parseRegistrationInput({
        username: '  Alice  ',
        email: '  Alice@Example.COM  ',
        password: 'mot-de-passe-solide',
        role: 'stringer',
    })

    assert.deepEqual(result, {
        ok: true,
        data: {
            username: 'alice',
            email: 'alice@example.com',
            password: 'mot-de-passe-solide',
            role: 'stringer',
            firstName: null,
            lastName: null,
        },
    })
})

test('registration requires a valid email in its own field', () => {
    const missingEmail = parseRegistrationInput({
        username: 'alice',
        password: 'mot-de-passe-solide',
        role: 'stringer',
    })
    const invalidEmail = parseRegistrationInput({
        username: 'alice',
        email: 'alice-at-example.com',
        password: 'mot-de-passe-solide',
        role: 'stringer',
    })

    assert.deepEqual(missingEmail, { ok: false, error: 'Adresse e-mail invalide' })
    assert.deepEqual(invalidEmail, { ok: false, error: 'Adresse e-mail invalide' })
})

test('profile settings normalize username and email', () => {
    const result = parseProfileSettingsInput(formData({
        username: '  Mon Atelier  ',
        email: '  Contact@Atelier.FR  ',
    }))

    assert.deepEqual(result, {
        ok: true,
        data: { username: 'mon atelier', email: 'contact@atelier.fr' },
    })
})

test('authenticated role alone determines its destination', () => {
    assert.equal(destinationForRole('player'), '/player')
    assert.equal(destinationForRole('stringer'), '/dashboard')
    assert.equal(destinationForRole('unexpected'), '/login')
})

test('job input rejects negative prices and unsupported sports', () => {
    const excessiveDiscount = parseJobInput(formData({
        firstName: 'Alice',
        sport: 'Tennis',
        racketBrand: 'Babolat',
        tension: '24',
        stringSource: 'shop',
        stringId: '1',
        discount: '-2',
        cost: '5',
    }))
    const unsupportedSport = parseJobInput(formData({
        firstName: 'Alice',
        sport: 'Football',
        tension: '24',
        stringSource: 'player',
        discount: '0',
        cost: '5',
    }))

    assert.deepEqual(excessiveDiscount, { ok: false, error: 'Remise invalide' })
    assert.deepEqual(unsupportedSport, { ok: false, error: 'Sport invalide' })
})

test('job input requires an atelier reference only for an atelier string', () => {
    const missingAtelierString = parseJobInput(formData({
        firstName: 'Alice',
        sport: 'Tennis',
        racketBrand: 'Babolat',
        tension: '24',
        stringSource: 'shop',
        discount: '0',
    }))
    const playerString = parseJobInput(formData({
        firstName: 'Alice',
        sport: 'Tennis',
        racketBrand: 'Babolat',
        tension: '24',
        stringSource: 'player',
        playerStringName: '  Wilson Revolve 1.25  ',
        discount: '0',
    }))

    assert.deepEqual(missingAtelierString, { ok: false, error: 'Cordage atelier requis' })
    assert.equal(playerString.ok, true)
    if (playerString.ok) {
        assert.equal(playerString.data.stringId, null)
        assert.equal(playerString.data.playerStringName, 'Wilson Revolve 1.25')
    }
})

test('job input returns bounded numeric values for a valid form', () => {
    const result = parseJobInput(formData({
        firstName: '  Alice  ',
        sport: 'Badminton',
        racketBrand: '  Yonex  ',
        tension: '12.5',
        stringSource: 'shop',
        discount: '3',
        cost: '4.5',
        stringId: '12',
    }))

    assert.deepEqual(result, {
        ok: true,
        data: {
            customerId: null,
            firstName: 'Alice',
            lastName: null,
            sport: 'Badminton',
            racketBrand: 'Yonex',
            racketModel: null,
            tension: '12.5',
            stringSource: 'shop',
            playerStringName: null,
            discount: 3,
            cost: 4.5,
            stringId: 12,
            cross: null,
        },
    })
})

test('job input requires and trims the racket brand', () => {
    const missingBrand = parseJobInput(formData({
        firstName: 'Alice',
        sport: 'Tennis',
        tension: '24',
        stringSource: 'player',
        discount: '0',
    }))

    assert.deepEqual(missingBrand, { ok: false, error: 'Marque de raquette invalide' })
})

test('racket model is trimmed and oversized models are rejected', () => {
    const values = { firstName:'Alice',sport:'Tennis',racketBrand:'Yonex',tension:'24',stringSource:'player',racketModel:'  Astrox 88D  ' }
    const result = parseJobInput(formData(values))
    assert.equal(result.ok && result.data.racketModel,'Astrox 88D')
    assert.equal(parseJobInput(formData({...values,racketModel:'a'.repeat(121)})).ok,false)
})

test('reel costs require a complete pair and a positive integer yield', () => {
    const values = {brand:'Yonex',model:'BG65',price:'8',reelCost:'100',jobsPerReel:'20'}
    const result = parseStringReferenceInput(formData(values))
    assert.equal(result.ok && result.data.reelCost,100)
    assert.equal(result.ok && result.data.jobsPerReel,20)
    assert.equal(parseStringReferenceInput(formData({...values,jobsPerReel:''})).ok,false)
    assert.equal(parseStringReferenceInput(formData({...values,jobsPerReel:'0'})).ok,false)
    assert.equal(parseStringReferenceInput(formData({...values,jobsPerReel:'2.5'})).ok,false)
})

test('revenue counts paid sales at their full price', () => {
    assert.equal(revenueForJob({ price: 25, cost: 8, isPaid: true }), 25)
    assert.equal(revenueForJob({ price: 25, cost: 8, isPaid: false }), 0)
})

test('returned unpaid status targets completed returned jobs that still need payment', () => {
    assert.deepEqual(getJobStatusWhere('returned-unpaid'), {
        isDone: true,
        isReturned: true,
        isPaid: false,
    })
})

test('atelier pricing adds labor and string while player reel pricing charges labor only', () => {
    assert.equal(calculateJobPrice({ laborPrice: 12, stringPrice: 8, stringSource: 'shop', discount: 0 }), 20)
    assert.equal(calculateJobPrice({ laborPrice: 12, stringPrice: null, stringSource: 'player', discount: 0 }), 12)
    assert.equal(calculateJobPrice({ laborPrice: 12, stringPrice: 8, stringSource: 'shop', discount: 3.5 }), 16.5)
})

test('job pricing never becomes negative after a discount', () => {
    assert.equal(calculateJobPrice({ laborPrice: 10, stringPrice: null, stringSource: 'player', discount: 25 }), 0)
})

test('pricing settings accept a bounded pose price and reject invalid values', () => {
    assert.deepEqual(parsePricingSettingsInput(formData({ laborPrice: '12.5' })), {
        ok: true,
        data: { laborPrice: 12.5 },
    })
    assert.deepEqual(parsePricingSettingsInput(formData({ laborPrice: '-1' })), {
        ok: false,
        error: 'Prix de pose invalide',
    })
    assert.deepEqual(parsePricingSettingsInput(formData({ laborPrice: 'NaN' })), {
        ok: false,
        error: 'Prix de pose invalide',
    })
})

test('string reference input requires a positive finite price', () => {
    const result = parseStringReferenceInput(formData({
        brand: 'Babolat',
        model: 'RPM Blast',
        price: 'NaN',
    }))

    assert.deepEqual(result, { ok: false, error: 'Prix invalide' })
})

test('a racket cannot be returned before the stringing is done', () => {
    assert.equal(canToggleJobStatus({ isDone: false, isReturned: false }, 'isReturned'), false)
    assert.equal(canToggleJobStatus({ isDone: true, isReturned: false }, 'isReturned'), true)
})

test('payment stays independent while a returned racket cannot become unfinished', () => {
    assert.equal(canToggleJobStatus({ isDone: false, isReturned: false }, 'isPaid'), true)
    assert.equal(canToggleJobStatus({ isDone: true, isReturned: true }, 'isDone'), false)
    assert.equal(canToggleJobStatus({ isDone: true, isReturned: true }, 'isReturned'), true)
})

test('job status fields are runtime allowlisted at the server boundary', () => {
    assert.equal(isJobStatusField('isDone'), true)
    assert.equal(isJobStatusField('isPaid'), true)
    assert.equal(isJobStatusField('isReturned'), true)
    assert.equal(isJobStatusField('userId'), false)
    assert.equal(isJobStatusField(undefined), false)
})

test('login accepts a username or an e-mail, the e-mail being tried first when it contains @', () => {
    assert.deepEqual(loginLookups('  Alice '), [{ username: 'alice' }])
    assert.deepEqual(loginLookups(' Alice@Example.COM '), [{ email: 'alice@example.com' }, { username: 'alice@example.com' }])
    assert.deepEqual(loginLookups('alice@example.com', 'player'), [{ email: 'alice@example.com', role: 'player' }, { username: 'alice@example.com', role: 'player' }])
})

test('hybrid job input reads the cross string and rejects the same reel twice', () => {
    const base = { firstName: 'A', sport: 'Tennis', racketBrand: 'Yonex', tension: '24/23', stringSource: 'shop', stringId: '3', hybrid: 'on' }
    const shop = parseJobInput(formData({ ...base, crossStringSource: 'shop', crossStringId: '4' }))
    assert.deepEqual(shop.ok && shop.data.cross, { stringSource: 'shop', stringId: 4, playerStringName: null })
    const player = parseJobInput(formData({ ...base, crossStringSource: 'player', crossPlayerStringName: ' Boyau ' }))
    assert.deepEqual(player.ok && player.data.cross, { stringSource: 'player', stringId: null, playerStringName: 'Boyau' })
    assert.deepEqual(parseJobInput(formData({ ...base, crossStringSource: 'shop', crossStringId: '3' })), { ok: false, error: 'Choisissez deux cordages différents pour un hybride' })
    assert.deepEqual(parseJobInput(formData({ ...base, crossStringSource: 'shop' })), { ok: false, error: 'Choisissez le cordage des travers' })
    const single = parseJobInput(formData({ ...base, hybrid: '', crossStringSource: 'shop', crossStringId: '4' }))
    assert.equal(single.ok && single.data.cross, null)
})

test('hybrid price uses half of each string', () => {
    assert.equal(calculateJobPrice({ laborPrice: 12, stringPrice: 16, stringSource: 'shop', discount: 0, cross: { stringPrice: 8, stringSource: 'shop' } }), 24)
    assert.equal(calculateJobPrice({ laborPrice: 12, stringPrice: 16, stringSource: 'shop', discount: 0, cross: { stringPrice: null, stringSource: 'player' } }), 20)
})
