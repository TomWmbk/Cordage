import assert from 'node:assert/strict'
import test from 'node:test'

import { ActionError, runAction } from '../lib/action-result.ts'
import {
    customerMatchesSearch,
    matchingCustomers,
    parseCustomerInput,
    parseJobInput,
    parsePasswordChangeInput,
} from '../lib/domain.ts'

function formData(values: Record<string, string>): FormData {
    const data = new FormData()
    Object.entries(values).forEach(([key, value]) => data.set(key, value))
    return data
}

const customers = [
    { id: 1, firstName: 'Thomas', lastName: 'Martin' },
    { id: 2, firstName: 'Thomas', lastName: 'Durand' },
    { id: 3, firstName: 'Élodie', lastName: null },
]

test('two customers sharing a first name are told apart by their last name', () => {
    assert.deepEqual(matchingCustomers(customers, 'thomas', 'MARTIN').map((c) => c.id), [1])
    assert.deepEqual(matchingCustomers(customers, 'Thomas', 'Petit'), [])
})

test('a first name alone is ambiguous when several customers share it', () => {
    assert.equal(matchingCustomers(customers, 'Thomas', null).length, 2)
    assert.deepEqual(matchingCustomers(customers, 'elodie', null).map((c) => c.id), [3])
})

test('customer search ignores accents and case across first and last name', () => {
    assert.equal(customerMatchesSearch(customers[2], 'elo'), true)
    assert.equal(customerMatchesSearch(customers[1], 'thomas dur'), true)
    assert.equal(customerMatchesSearch(customers[0], 'durand'), false)
})

test('tension accepts both main/cross orders', () => {
    for (const tension of ['24/23', '23/24', '24,5/23']) {
        const result = parseJobInput(formData({ firstName: 'A', sport: 'Tennis', racketBrand: 'Yonex', tension, stringSource: 'player' }))
        assert.equal(result.ok, true, tension)
    }
})

test('job input carries an explicitly selected customer and rejects a forged one', () => {
    const base = { firstName: 'Thomas', lastName: 'Martin', sport: 'Tennis', racketBrand: 'Yonex', tension: '24', stringSource: 'player' }
    const selected = parseJobInput(formData({ ...base, customerId: '12' }))
    assert.equal(selected.ok && selected.data.customerId, 12)
    assert.equal(selected.ok && selected.data.lastName, 'Martin')
    assert.deepEqual(parseJobInput(formData({ ...base, customerId: '-1' })), { ok: false, error: 'Client invalide' })
})

test('customer details validate phone and e-mail', () => {
    const valid = parseCustomerInput(formData({ firstName: ' Léa ', lastName: '', phone: '+33 6 12 34 56 78', email: 'LEA@Example.fr', sport: 'Badminton' }))
    assert.deepEqual(valid, { ok: true, data: { firstName: 'Léa', lastName: null, phone: '+33 6 12 34 56 78', email: 'lea@example.fr', sport: 'Badminton' } })
    assert.deepEqual(parseCustomerInput(formData({ firstName: 'Léa', phone: 'appelle-moi', sport: 'Tennis' })), { ok: false, error: 'Numéro de téléphone invalide' })
    assert.deepEqual(parseCustomerInput(formData({ firstName: 'Léa', email: 'pas-un-email', sport: 'Tennis' })), { ok: false, error: 'Adresse e-mail invalide' })
})

test('password change requires a matching confirmation of at least 8 characters', () => {
    assert.equal(parsePasswordChangeInput(formData({ currentPassword: 'ancien', newPassword: 'nouveau-mdp', confirmPassword: 'nouveau-mdp' })).ok, true)
    assert.equal(parsePasswordChangeInput(formData({ currentPassword: 'ancien', newPassword: 'court', confirmPassword: 'court' })).ok, false)
    assert.deepEqual(
        parsePasswordChangeInput(formData({ currentPassword: 'ancien', newPassword: 'nouveau-mdp', confirmPassword: 'autre-mdp' })),
        { ok: false, error: 'Les deux nouveaux mots de passe ne correspondent pas' },
    )
})

test('expected action errors are returned while unexpected ones still throw', async () => {
    assert.deepEqual(await runAction(async () => { throw new ActionError('Client introuvable') }), { ok: false, error: 'Client introuvable' })
    assert.deepEqual(await runAction(async () => 42), { ok: true, data: 42 })
    await assert.rejects(runAction(async () => { throw new Error('base indisponible') }), /base indisponible/)
})
