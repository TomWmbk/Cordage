import { randomInt } from 'node:crypto'

export function generateReferenceCode(): string {
    return String(randomInt(1000, 10_000))
}
