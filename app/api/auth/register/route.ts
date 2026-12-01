import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { parseRegistrationInput } from '@/lib/domain'
import { Prisma } from '@prisma/client'
import { generateReferenceCode } from '@/lib/stringer-reference'

export async function POST(request: Request) {
    try {
        const contentLength = Number(request.headers.get('content-length') || 0)
        if (contentLength > 4_096) {
            return NextResponse.json({ error: 'Requête trop volumineuse' }, { status: 413 })
        }

        const parsed = parseRegistrationInput(await request.json())
        if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
        const { username, email, password, role, firstName, lastName } = parsed.data

        // Vérifier si l'utilisateur existe déjà
        const existingUser = await db.user.findFirst({
            where: { role, OR: [{ username }, { email }] },
            select: { username: true, email: true },
        })

        if (existingUser) {
            return NextResponse.json(
                { error: existingUser.email === email ? 'Cette adresse e-mail est déjà utilisée' : 'Ce nom d\'utilisateur est déjà utilisé' },
                { status: 409 }
            )
        }

        // Hash du mot de passe
        const hashedPassword = await bcrypt.hash(password, 12)

        // Créer l'utilisateur
        await db.user.create({
            data: {
                username,
                email,
                password: hashedPassword,
                role,
                firstName,
                lastName,
                referenceCode: generateReferenceCode(),
            }
        })

        return NextResponse.json(
            {
                success: true,
                message: 'Compte créé avec succès',
            },
            { status: 201 }
        )
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return NextResponse.json(
                { error: 'Ce nom d’utilisateur ou cette adresse e-mail est déjà utilisé' },
                { status: 409 },
            )
        }
        console.error('Registration error:', error)
        return NextResponse.json(
            { error: 'Une erreur est survenue lors de la création du compte' },
            { status: 500 }
        )
    }
}
