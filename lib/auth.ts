import { cache } from "react"
import { getServerSession } from "next-auth/next"
import { authOptions } from "../app/api/auth/[...nextauth]/route"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { destinationForRole, type UserRole } from "@/lib/domain"

export async function getSession() {
    return await getServerSession(authOptions)
}

export async function getCurrentUserId(): Promise<number> {
    return (await getCurrentUser()).id
}

export const getCurrentUser = cache(async function getCurrentUser() {
    const session = await getSession()
    const userId = Number(session?.user?.id)

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        redirect('/login')
    }

    const user = await db.user.findUnique({
        where: { id: userId },
        select: { id: true, username: true, email: true, role: true, laborPrice: true, referenceCode: true, firstName: true, lastName: true, phone: true },
    })

    // Compte supprimé depuis un autre appareil : le proxy efface ce jeton orphelin.
    // Jeton d'un autre compte (base recréée) : sans ça, proxy et page se renvoient en boucle.
    if (!user || user.role !== session?.user?.role) redirect('/login?expired=1')
    return user
})

export async function requireRole(role: UserRole) {
    const user = await getCurrentUser()

    if (user.role !== role) {
        redirect(destinationForRole(user.role))
    }

    return user
}
