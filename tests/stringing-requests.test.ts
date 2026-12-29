import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStringingRequestInput } from '../lib/domain.ts'
import { describeRequest, requestReferenceIds } from '../lib/stringing-requests.ts'

const references = [
    { id: 1, brand: 'Babolat', model: 'RPM', gauge: '1.25', price: 16, isInStock: true },
    { id: 2, brand: 'Luxilon', model: 'Alu', gauge: null, price: 8, isInStock: false },
]
const single = { stringSource: 'shop', stringReferenceId: 1, playerStringName: null, crossStringSource: null, crossStringReferenceId: null, crossPlayerStringName: null }

test('a client request can be a hybrid, with the same rules as a job', () => {
    const data = new FormData()
    for (const [key, value] of Object.entries({ stringerId: '4', sport: 'Tennis', racketBrand: 'Yonex', tension: '24/23', stringSource: 'shop', stringId: '1' })) data.set(key, value)
    const simple = parseStringingRequestInput(data)
    assert.equal(simple.ok && simple.data.cross, null)
    data.set('hybrid', 'on')
    assert.equal(parseStringingRequestInput(data).ok, false)
    data.set('crossStringSource', 'shop')
    data.set('crossStringId', '1')
    assert.deepEqual(parseStringingRequestInput(data), { ok: false, error: 'Choisissez deux cordages différents pour un hybride' })
    data.set('crossStringId', '2')
    const hybrid = parseStringingRequestInput(data)
    assert.deepEqual(hybrid.ok && hybrid.data.cross, { stringSource: 'shop', stringId: 2, playerStringName: null })
})

test('the stringer reads both strings and the same estimate as the final price', () => {
    assert.deepEqual(describeRequest(single, references, 12), { label: 'Babolat RPM 1.25', estimate: 28 })
    assert.deepEqual(describeRequest({ ...single, crossStringSource: 'shop', crossStringReferenceId: 2 }, references, 12), { label: 'Hybride · Babolat RPM 1.25 / Luxilon Alu (plus en vente)', estimate: 24 })
    assert.deepEqual(describeRequest({ ...single, stringSource: 'player', stringReferenceId: null, crossStringSource: 'player', crossPlayerStringName: 'Boyau' }, references, 12), { label: 'Hybride · Cordage du client / Cordage du client · Boyau', estimate: 12 })
    assert.equal(describeRequest({ ...single, stringReferenceId: 9 }, references, 12).label, 'Cordage atelier supprimé')
    assert.deepEqual(requestReferenceIds([single, { ...single, crossStringSource: 'shop', crossStringReferenceId: 2 }]), [1, 1, 2])
})
