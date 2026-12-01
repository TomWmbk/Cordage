import { randomInt } from 'node:crypto'

export function generateReferenceCode(): string {
    return String(randomInt(1000, 10_000))
}

export function formatStringerReference(user: { username: string; referenceCode: string | null }): string | null {
    return user.referenceCode ? `${user.username}#${user.referenceCode}` : null
}
