import { calculateJobPrice, type StringSource } from './domain.ts'

type RequestStrings = {
    stringSource: string; stringReferenceId: number | null; playerStringName: string | null
    crossStringSource: string | null; crossStringReferenceId: number | null; crossPlayerStringName: string | null
}
type Reference = { id: number; brand: string; model: string; gauge: string | null; price: number; isInStock: boolean }

export function requestReferenceIds(requests: RequestStrings[]) {
    return requests.flatMap((request) => [request.stringReferenceId, request.crossStringReferenceId]).filter((id) => id !== null)
}

const source = (value: string): StringSource => value === 'player' ? 'player' : 'shop'

// Cordage et prix indicatif d'une demande, pour la page Demandes et l'app mobile.
export function describeRequest(request: RequestStrings, references: Reference[], laborPrice: number) {
    const describe = (stringSource: string, id: number | null, playerName: string | null) => {
        const reference = stringSource === 'player' ? undefined : references.find((candidate) => candidate.id === id)
        const label = stringSource === 'player'
            ? `Cordage du client${playerName ? ` · ${playerName}` : ''}`
            : reference
                ? [reference.brand, reference.model, reference.gauge].filter(Boolean).join(' ') + (reference.isInStock ? '' : ' (plus en vente)')
                : 'Cordage atelier supprimé'
        return { label, price: reference?.price ?? null }
    }
    const mains = describe(request.stringSource, request.stringReferenceId, request.playerStringName)
    const crosses = request.crossStringSource === null ? null : describe(request.crossStringSource, request.crossStringReferenceId, request.crossPlayerStringName)
    return {
        label: crosses ? `Hybride · ${mains.label} / ${crosses.label}` : mains.label,
        estimate: calculateJobPrice({
            laborPrice, discount: 0, stringPrice: mains.price, stringSource: source(request.stringSource),
            cross: crosses ? { stringPrice: crosses.price, stringSource: source(request.crossStringSource!) } : null,
        }),
    }
}
