import NextAuth, { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { db } from "@/lib/db"
import bcrypt from "bcryptjs"
import { isUserRole, loginLookups, type UserRole } from "@/lib/domain"

export const authOptions: NextAuthOptions = {
    secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
    providers: [
        CredentialsProvider({
            name: 'Credentials',
            credentials: {
                username: { label: "Nom d’utilisateur ou e-mail", type: "text" },
                password: { label: "Password", type: "password" },
                role: { label: "Espace", type: "text" },
            },
            async authorize(credentials) {
                if (!credentials?.username || !credentials?.password) {
                    return null
                }

                const role = isUserRole(credentials.role) ? credentials.role : undefined
                const findUser = async (scope?: UserRole) => {
                    for (const where of loginLookups(credentials.username, scope)) {
                        const found = await db.user.findFirst({ where })
                        if (found) return found
                    }
                    return null
                }
                // Le compte du rôle choisi d'abord ; sinon on cherche l'autre rôle pour le signaler.
                let user = await findUser(role)
                const isOtherRole = !user && role !== undefined
                if (isOtherRole) user = await findUser()

                if (!user) {
                    return null
                }

                const isValidPassword = await bcrypt.compare(
                    credentials.password,
                    user.password
                )

                if (!isValidPassword) {
                    return null
                }

                if (user.role !== 'stringer' && user.role !== 'player') return null
                // Signalé seulement après un mot de passe correct : l'onglet choisi ne correspond pas au compte.
                if (isOtherRole) throw new Error('WRONG_ROLE')

                return {
                    id: user.id.toString(),
                    name: user.username,
                    email: user.email,
                    role: user.role,
                    sessionVersion: user.sessionVersion,
                }
            },
        }),
    ],
    pages: {
        signIn: '/login',
    },
    session: {
        strategy: 'jwt',
    },
    callbacks: {
        async jwt({ token, user, trigger }) {
            if (user) {
                token.id = user.id
                token.role = user.role
                token.sessionVersion = user.sessionVersion
            }
            if (trigger === 'update' && token.id) {
                const currentUser = await db.user.findUnique({
                    where: { id: Number(token.id) },
                    select: { username: true, email: true },
                })
                if (currentUser) {
                    token.name = currentUser.username
                    token.email = currentUser.email
                }
            }
            return token
        },
        async session({ session, token }) {
            if (session.user && token.id) {
                session.user.id = token.id as string
                session.user.role = token.role as string
                session.user.sessionVersion = token.sessionVersion
            }
            return session
        },
    },
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
