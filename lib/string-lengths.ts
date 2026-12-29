import { SPORTS, type Sport } from './domain.ts'

export type SportLengths = { fullCm: number; mainsCm: number; crossesCm: number }
export type LengthsBySport = Record<Sport, SportLengths>

// Longueurs utilisées tant que le cordeur n'a pas réglé les siennes.
export const DEFAULT_LENGTHS: LengthsBySport = {
    Tennis: { fullCm: 1200, mainsCm: 650, crossesCm: 550 },
    Badminton: { fullCm: 1000, mainsCm: 500, crossesCm: 500 },
    Squash: { fullCm: 1000, mainsCm: 500, crossesCm: 500 },
}

const MAX_POSE_CM = 3_000

export function isSport(value: unknown): value is Sport {
    return typeof value === 'string' && SPORTS.includes(value as Sport)
}

export function parseMetres(value: FormDataEntryValue | null): number | null {
    if (typeof value !== 'string' || !/^\d{1,4}(?:[.,]\d{1,2})?$/.test(value.trim())) return null
    return Math.round(Number(value.trim().replace(',', '.')) * 100)
}

export function formatMetres(cm: number) {
    return `${(cm / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m`
}

export function lengthsBySport(rows: ({ sport: string } & SportLengths)[]): LengthsBySport {
    const lengths = { ...DEFAULT_LENGTHS }
    for (const { sport, fullCm, mainsCm, crossesCm } of rows) {
        if (isSport(sport)) lengths[sport] = { fullCm, mainsCm, crossesCm }
    }
    return lengths
}

// Un hybride prend les montants sur une bobine et les travers sur l'autre.
export function cutsFor(lengths: LengthsBySport, sport: string, hybrid: boolean) {
    const { fullCm, mainsCm, crossesCm } = lengths[isSport(sport) ? sport : 'Tennis']
    return { fullCm, mainsCm: hybrid ? mainsCm : fullCm, crossesCm }
}

// Pose de référence d'un cordage : sans sport précisé, la plus longue, pour ne pas surestimer le stock.
export function poseLength(lengths: LengthsBySport, sport: string | null) {
    return isSport(sport) ? lengths[sport].fullCm : Math.max(...SPORTS.map((key) => lengths[key].fullCm))
}

export function smallestCut(lengths: LengthsBySport) {
    return Math.min(...SPORTS.flatMap((sport) => Object.values(lengths[sport])))
}

// Champs : Tennis_full, Tennis_mains, Tennis_crosses, Badminton_full…
export function parseLengthsInput(formData: FormData): { ok: true; data: LengthsBySport } | { ok: false; error: string } {
    const lengths = { ...DEFAULT_LENGTHS }
    for (const sport of SPORTS) {
        const [fullCm, mainsCm, crossesCm] = ['full', 'mains', 'crosses'].map((part) => parseMetres(formData.get(`${sport}_${part}`)))
        if (![fullCm, mainsCm, crossesCm].every((cm) => cm !== null && cm >= 100 && cm <= MAX_POSE_CM)) {
            return { ok: false, error: `${sport} : indiquez trois longueurs entre 1 et 30 m` }
        }
        lengths[sport] = { fullCm: fullCm!, mainsCm: mainsCm!, crossesCm: crossesCm! }
    }
    return { ok: true, data: lengths }
}
