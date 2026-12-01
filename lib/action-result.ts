// Next.js masque en production le message des erreurs levées par une server action :
// les erreurs attendues sont donc renvoyées comme valeur.
export type ActionResult<T = undefined> =
    | { ok: true; data: T }
    | { ok: false; error: string }

export class ActionError extends Error {}

export async function runAction<T>(operation: () => Promise<T>): Promise<ActionResult<T>> {
    try {
        return { ok: true, data: await operation() }
    } catch (error) {
        if (error instanceof ActionError) return { ok: false, error: error.message }
        throw error
    }
}
