export const USER_ROLES = ['stringer', 'player'] as const
export const PUBLIC_USER_ROLES = ['stringer', 'player'] as const
export const SPORTS = ['Tennis', 'Badminton', 'Squash'] as const
export const RACKET_BRANDS = ['Babolat', 'Wilson', 'Head', 'Yonex', 'Tecnifibre', 'Dunlop', 'Prince', 'Artengo', 'Victor', 'Li-Ning', 'Carlton'] as const
export const STRING_TYPES = ['Monofilament', 'Multifilament', 'Boyau', 'Hybride', 'Synthétique'] as const
export const STRING_SOURCES = ['shop', 'player'] as const

export type UserRole = (typeof USER_ROLES)[number]
export type Sport = (typeof SPORTS)[number]
export type StringSource = (typeof STRING_SOURCES)[number]

type ValidationResult<T> =
    | { ok: true; data: T }
    | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function boundedText(value: FormDataEntryValue | null, maximum: number): string | null {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    return trimmed.length > 0 && trimmed.length <= maximum ? trimmed : null
}

function finiteNumber(value: FormDataEntryValue | null): number | null {
    if (typeof value !== 'string' || value.trim() === '') return null
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
}
function parseTension(value: FormDataEntryValue | null): string | null {
    if (typeof value !== 'string' || value.trim() === '') return null

    const normalized = value.trim().replaceAll(',', '.')

    if (!/^\d{1,2}(\.\d+)?(\/\d{1,2}(\.\d+)?)?$/.test(normalized)) {
        return null
    }

    const tensions = normalized.split('/').map(Number)

    if (tensions.some(t => !Number.isFinite(t) || t <= 0 || t > 50)) {
        return null
    }

    return normalized
}
export function normalizeName(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
}

export function customerDisplayName(customer: { firstName: string; lastName?: string | null }): string {
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ')
}

export function customerMatchesSearch(customer: { firstName: string; lastName?: string | null }, search: string): boolean {
    return normalizeName(customerDisplayName(customer)).includes(normalizeName(search))
}

// Sans nom de famille saisi, tous les homonymes de prénom correspondent : l'appelant
// doit alors refuser l'ambiguïté plutôt que fusionner deux clients. Un nom saisi sans
// fiche exacte retombe sur les fiches sans nom (créées avant que le nom existe).
export function matchingCustomers<T extends { firstName: string; lastName: string | null }>(
    customers: T[],
    firstName: string,
    lastName: string | null,
): T[] {
    const first = normalizeName(firstName)
    const sameFirstName = customers.filter((customer) => normalizeName(customer.firstName) === first)
    if (!lastName) return sameFirstName

    const last = normalizeName(lastName)
    const exact = sameFirstName.filter((customer) => normalizeName(customer.lastName ?? '') === last)
    return exact.length > 0 ? exact : sameFirstName.filter((customer) => !customer.lastName)
}

// Numéro français saisi en national (06…) converti au format international attendu par wa.me.
export function whatsappLink(phone: string, message: string): string | null {
    const digits = phone.replace(/\D/g, '')
    const international = phone.trim().startsWith('+') ? digits
        : digits.startsWith('00') ? digits.slice(2)
        : digits.length === 10 && digits.startsWith('0') ? `33${digits.slice(1)}`
        : digits
    return international.length >= 8 ? `https://wa.me/${international}?text=${encodeURIComponent(message)}` : null
}

export function formatEuros(value: number) {
    return value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
}

export function isUserRole(value: unknown): value is UserRole {
    return typeof value === 'string' && USER_ROLES.includes(value as UserRole)
}

export function destinationForRole(role: unknown): '/dashboard' | '/player' | '/login' {
    if (role === 'stringer') return '/dashboard'
    if (role === 'player') return '/player'
    return '/login'
}

// Un identifiant avec @ est d'abord cherché comme e-mail : un nom d'utilisateur égal à
// l'e-mail d'un autre compte ne peut donc pas intercepter sa connexion.
export function loginLookups(identifier: string, role?: UserRole): ({ email: string; role?: UserRole } | { username: string; role?: UserRole })[] {
    const value = identifier.trim().toLowerCase()
    const scope = role ? { role } : {}
    return value.includes('@')
        ? [{ email: value, ...scope }, { username: value, ...scope }]
        : [{ username: value, ...scope }]
}

// Référence publique d'un compte (cordeur ou client) : username#1234
export function formatUserReference(user: { username: string; referenceCode: string | null }): string | null {
    return user.referenceCode ? `${user.username}#${user.referenceCode}` : null
}

export function parseUserReference(value: unknown): { username: string; referenceCode: string } | null {
    if (typeof value !== 'string') return null
    const match = /^(.{3,50})#(\d{4})$/.exec(value.trim())
    return match ? { username: match[1].toLowerCase(), referenceCode: match[2] } : null
}

export function parseRegistrationInput(input: unknown): ValidationResult<{
    username: string
    email: string
    password: string
    role: UserRole
    firstName: string | null
    lastName: string | null
}> {
    if (!isRecord(input)) return { ok: false, error: 'Requête invalide' }

    const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : ''
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
    const password = typeof input.password === 'string' ? input.password : ''

    if (username.length < 3 || username.length > 50) {
        return { ok: false, error: 'Le nom d’utilisateur doit contenir entre 3 et 50 caractères' }
    }
    if (!isValidEmail(email)) {
        return { ok: false, error: 'Adresse e-mail invalide' }
    }
    if (password.length < 8 || password.length > 128) {
        return { ok: false, error: 'Le mot de passe doit contenir entre 8 et 128 caractères' }
    }
    if (typeof input.role !== 'string' || !PUBLIC_USER_ROLES.includes(input.role as UserRole)) {
        return { ok: false, error: 'Rôle invalide' }
    }
    const role = input.role as UserRole
    if (role === 'stringer') return { ok: true, data: { username, email, password, role, firstName: null, lastName: null } }

    // Un client s'identifie auprès de son cordeur par son nom.
    const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : ''
    const lastName = typeof input.lastName === 'string' && input.lastName.trim() ? input.lastName.trim() : null
    if (!firstName || firstName.length > 80) return { ok: false, error: 'Prénom invalide' }
    if (lastName && lastName.length > 80) return { ok: false, error: 'Nom invalide' }

    return { ok: true, data: { username, email, password, role, firstName, lastName } }
}

function isValidEmail(value: string): boolean {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function parseProfileSettingsInput(formData: FormData): ValidationResult<{
    username: string
    email: string
}> {
    const usernameValue = formData.get('username')
    const emailValue = formData.get('email')
    const username = typeof usernameValue === 'string' ? usernameValue.trim().toLowerCase() : ''
    const email = typeof emailValue === 'string' ? emailValue.trim().toLowerCase() : ''

    if (username.length < 3 || username.length > 50) {
        return { ok: false, error: 'Le nom d’utilisateur doit contenir entre 3 et 50 caractères' }
    }
    if (!isValidEmail(email)) return { ok: false, error: 'Adresse e-mail invalide' }

    return { ok: true, data: { username, email } }
}

type RacketInput = {
    sport: Sport
    racketBrand: string
    racketModel: string | null
    tension: string
    stringSource: StringSource
    playerStringName: string | null
    stringId: number | null
}

// Champs communs à une pose saisie par le cordeur et à une demande envoyée par le client.
function parseRacketInput(formData: FormData): ValidationResult<RacketInput> {
    const sport = formData.get('sport')
    const racketBrand = boundedText(formData.get('racketBrand'), 80)
    const modelValue = formData.get('racketModel')
    const racketModel = typeof modelValue === 'string' && modelValue.trim() ? boundedText(modelValue, 120) : null
    const tension = parseTension(formData.get('tension'))
    const stringSource = formData.get('stringSource')
    const playerStringNameValue = formData.get('playerStringName')
    const playerStringName = typeof playerStringNameValue === 'string' && playerStringNameValue.trim()
        ? playerStringNameValue.trim().slice(0, 120)
        : null
    const rawStringId = finiteNumber(formData.get('stringId'))

    if (typeof sport !== 'string' || !SPORTS.includes(sport as Sport)) {
        return { ok: false, error: 'Sport invalide' }
    }
    if (!racketBrand) return { ok: false, error: 'Marque de raquette invalide' }
    if (modelValue && (typeof modelValue !== 'string' || modelValue.trim().length > 120)) return { ok: false, error: 'Modèle de raquette invalide' }
    if (tension === null) {
        return { ok: false, error: 'Tension invalide' }
    }
    if (typeof stringSource !== 'string' || !STRING_SOURCES.includes(stringSource as StringSource)) {
        return { ok: false, error: 'Source du cordage invalide' }
    }
    if (stringSource === 'shop' && (rawStringId === null || !Number.isInteger(rawStringId) || rawStringId <= 0)) {
        return { ok: false, error: 'Cordage atelier requis' }
    }
    if (rawStringId !== null && (!Number.isInteger(rawStringId) || rawStringId <= 0)) {
        return { ok: false, error: 'Cordage invalide' }
    }

    return {
        ok: true,
        data: {
            sport: sport as Sport,
            racketBrand,
            racketModel,
            tension,
            stringSource: stringSource as StringSource,
            playerStringName,
            stringId: stringSource === 'shop' ? rawStringId : null,
        },
    }
}

export type CrossString = { stringSource: StringSource; stringId: number | null; playerStringName: string | null }

// Hybride : second cordage pour les travers, absent si la case n'est pas cochée.
function parseCrossString(formData: FormData, mains: RacketInput): ValidationResult<CrossString | null> {
    if (formData.get('hybrid') !== 'on') return { ok: true, data: null }
    const source = formData.get('crossStringSource')
    if (typeof source !== 'string' || !STRING_SOURCES.includes(source as StringSource)) return { ok: false, error: 'Cordage des travers invalide' }
    const rawId = finiteNumber(formData.get('crossStringId'))
    const nameValue = formData.get('crossPlayerStringName')
    const playerStringName = typeof nameValue === 'string' && nameValue.trim() ? nameValue.trim().slice(0, 120) : null
    if (source === 'shop' && (rawId === null || !Number.isInteger(rawId) || rawId <= 0)) return { ok: false, error: 'Choisissez le cordage des travers' }
    if (source === 'shop' && mains.stringSource === 'shop' && rawId === mains.stringId) return { ok: false, error: 'Choisissez deux cordages différents pour un hybride' }
    return { ok: true, data: { stringSource: source as StringSource, stringId: source === 'shop' ? rawId : null, playerStringName: source === 'player' ? playerStringName : null } }
}

export function parseJobInput(formData: FormData): ValidationResult<RacketInput & {
    customerId: number | null
    firstName: string
    lastName: string | null
    discount: number
    cost: number
    cross: CrossString | null
}> {
    const firstName = boundedText(formData.get('firstName'), 80)
    const lastNameValue = formData.get('lastName')
    const lastName = boundedText(lastNameValue, 80)
    const rawCustomerId = finiteNumber(formData.get('customerId'))
    const discount = finiteNumber(formData.get('discount')) ?? 0
    const cost = finiteNumber(formData.get('cost')) ?? 0

    if (!firstName) return { ok: false, error: 'Prénom invalide' }
    if (typeof lastNameValue === 'string' && lastNameValue.trim().length > 80) return { ok: false, error: 'Nom invalide' }
    if (rawCustomerId !== null && (!Number.isSafeInteger(rawCustomerId) || rawCustomerId <= 0)) {
        return { ok: false, error: 'Client invalide' }
    }
    const racket = parseRacketInput(formData)
    if (!racket.ok) return racket
    if (discount < 0 || discount > 10_000) return { ok: false, error: 'Remise invalide' }
    if (cost < 0 || cost > 10_000) return { ok: false, error: 'Coût invalide' }
    const cross = parseCrossString(formData, racket.data)
    if (!cross.ok) return cross

    return { ok: true, data: { ...racket.data, customerId: rawCustomerId, firstName, lastName, discount, cost, cross: cross.data } }
}

export function parseStringingRequestInput(formData: FormData): ValidationResult<RacketInput & {
    stringerId: number
    message: string | null
}> {
    const stringerId = finiteNumber(formData.get('stringerId'))
    const messageValue = formData.get('message')
    const message = typeof messageValue === 'string' && messageValue.trim() ? messageValue.trim() : null

    if (stringerId === null || !Number.isSafeInteger(stringerId) || stringerId <= 0) return { ok: false, error: 'Choisissez votre cordeur' }
    const racket = parseRacketInput(formData)
    if (!racket.ok) return racket
    if (message && message.length > 500) return { ok: false, error: 'Le message ne doit pas dépasser 500 caractères' }

    return { ok: true, data: { ...racket.data, stringerId, message } }
}

export function calculateJobPrice({
    laborPrice,
    stringPrice,
    stringSource,
    discount,
    cross,
}: {
    laborPrice: number
    stringPrice: number | null
    stringSource: StringSource
    discount: number
    cross?: { stringPrice: number | null; stringSource: StringSource } | null
}): number {
    const mains = stringSource === 'shop' ? (stringPrice ?? 0) : 0
    // Un hybride utilise une demi-garniture de chaque cordage.
    const strings = cross ? (mains + (cross.stringSource === 'shop' ? (cross.stringPrice ?? 0) : 0)) / 2 : mains
    const standardPrice = laborPrice + strings
    return Math.max(0, Math.round((standardPrice - discount) * 100) / 100)
}

export function jobStringLabel(job: { stringName: string | null; stringSource: string; crossStringName?: string | null; crossStringSource?: string | null }): string {
    const mains = job.stringSource === 'player' ? job.stringName ?? 'Bobine du joueur' : job.stringName ?? 'Cordage atelier'
    if (!job.crossStringSource) return mains
    const crosses = job.crossStringName ?? (job.crossStringSource === 'player' ? 'Bobine du joueur' : 'Cordage atelier')
    return `${mains} / ${crosses}`
}

export function revenueForJob(job: { price: number; cost?: number; isPaid: boolean }): number {
    return job.isPaid ? job.price : 0
}

type JobStatusWhere = {
    OR?: Array<{ isDone?: boolean; isPaid?: boolean; isReturned?: boolean }>
    isDone?: boolean
    isPaid?: boolean
    isReturned?: boolean
}

export function getJobStatusWhere(status: unknown): JobStatusWhere {
    if (status === 'active') {
        return {
            OR: [
                { isDone: false },
                { isPaid: false },
                { isReturned: false },
            ],
        }
    }
    if (status === 'done') return { isDone: true }
    if (status === 'paid') return { isPaid: true }
    if (status === 'returned') return { isReturned: true }
    if (status === 'returned-unpaid') {
        return { isDone: true, isReturned: true, isPaid: false }
    }
    return {}
}

export function parsePricingSettingsInput(formData: FormData): ValidationResult<{ laborPrice: number }> {
    const laborPrice = finiteNumber(formData.get('laborPrice'))
    if (laborPrice === null || laborPrice < 0 || laborPrice > 10_000) {
        return { ok: false, error: 'Prix de pose invalide' }
    }
    return { ok: true, data: { laborPrice } }
}

export function parseStringReferenceInput(formData: FormData): ValidationResult<{
    brand: string
    model: string
    gauge: string | null
    price: number
    reelCost: number | null
    jobsPerReel: number | null
    type: string | null
    isInStock: boolean
}> {
    const brand = boundedText(formData.get('brand'), 80)
    const model = boundedText(formData.get('model'), 120)
    const gaugeValue = formData.get('gauge')
    const gauge = typeof gaugeValue === 'string' && gaugeValue.trim() ? gaugeValue.trim().slice(0, 20) : null
    const price = finiteNumber(formData.get('price'))
    const reelCost = finiteNumber(formData.get('reelCost'))
    const jobsPerReel = finiteNumber(formData.get('jobsPerReel'))
    if ((formData.get('reelCost') && reelCost === null) || (formData.get('jobsPerReel') && jobsPerReel === null) || (reelCost !== null && (reelCost < 0 || reelCost > 100000)) || (jobsPerReel !== null && (!Number.isInteger(jobsPerReel) || jobsPerReel < 1 || jobsPerReel > 1000)) || ((reelCost === null) !== (jobsPerReel === null))) return { ok: false, error: 'Renseignez le coût de la bobine et son nombre de poses (1 à 1000)' }
    const typeValue = formData.get('type')
    const type = typeof typeValue === 'string' && typeValue ? typeValue : null

    if (!brand) return { ok: false, error: 'Marque invalide' }
    if (!model) return { ok: false, error: 'Modèle invalide' }
    if (price === null || price <= 0 || price > 10_000) return { ok: false, error: 'Prix invalide' }
    if (type !== null && !STRING_TYPES.includes(type as (typeof STRING_TYPES)[number])) {
        return { ok: false, error: 'Type invalide' }
    }

    return {
        ok: true,
        data: {
            brand,
            model,
            gauge,
            price,
            reelCost,
            jobsPerReel,
            type,
            isInStock: formData.get('isInStock') === 'on',
        },
    }
}

export const JOB_STATUS_FIELDS = ['isDone', 'isPaid', 'isReturned'] as const
export type JobStatusField = (typeof JOB_STATUS_FIELDS)[number]

export function isJobStatusField(value: unknown): value is JobStatusField {
    return typeof value === 'string' && JOB_STATUS_FIELDS.includes(value as JobStatusField)
}

export function canToggleJobStatus(
    job: { isDone: boolean; isReturned: boolean },
    field: JobStatusField,
): boolean {
    if (field === 'isReturned' && !job.isReturned) return job.isDone
    if (field === 'isDone' && job.isDone && job.isReturned) return false
    return true
}

function parseContactInput(formData: FormData): ValidationResult<{
    firstName: string
    lastName: string | null
    phone: string | null
    email: string | null
}> {
    const text = (name: string) => {
        const value = formData.get(name)
        return typeof value === 'string' ? value.trim() : ''
    }
    const firstName = boundedText(formData.get('firstName'), 80)
    const lastName = text('lastName') || null
    const phone = text('phone') || null
    const email = text('email').toLowerCase() || null

    if (!firstName) return { ok: false, error: 'Prénom invalide' }
    if (lastName && lastName.length > 80) return { ok: false, error: 'Nom invalide' }
    if (phone && (!/^\+?[\d\s.()-]{6,30}$/.test(phone) || phone.replace(/\D/g, '').length < 6)) {
        return { ok: false, error: 'Numéro de téléphone invalide' }
    }
    if (email && !isValidEmail(email)) return { ok: false, error: 'Adresse e-mail invalide' }

    return { ok: true, data: { firstName, lastName, phone, email } }
}

export function parseCustomerInput(formData: FormData): ValidationResult<{
    firstName: string
    lastName: string | null
    phone: string | null
    email: string | null
    sport: Sport
}> {
    const contact = parseContactInput(formData)
    if (!contact.ok) return contact
    const sport = formData.get('sport')
    if (typeof sport !== 'string' || !SPORTS.includes(sport as Sport)) return { ok: false, error: 'Sport invalide' }

    return { ok: true, data: { ...contact.data, sport: sport as Sport } }
}

export function parsePasswordChangeInput(formData: FormData): ValidationResult<{
    currentPassword: string
    newPassword: string
}> {
    const currentPassword = formData.get('currentPassword')
    const newPassword = formData.get('newPassword')
    const confirmation = formData.get('confirmPassword')

    if (typeof currentPassword !== 'string' || !currentPassword) {
        return { ok: false, error: 'Saisissez votre mot de passe actuel' }
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
        return { ok: false, error: 'Le nouveau mot de passe doit contenir entre 8 et 128 caractères' }
    }
    if (newPassword !== confirmation) {
        return { ok: false, error: 'Les deux nouveaux mots de passe ne correspondent pas' }
    }
    return { ok: true, data: { currentPassword, newPassword } }
}

export function parsePlayerProfileInput(formData: FormData): ValidationResult<{
    firstName: string
    lastName: string | null
    phone: string | null
    email: string
}> {
    const contact = parseContactInput(formData)
    if (!contact.ok) return contact
    const { email, ...rest } = contact.data
    if (!email) return { ok: false, error: 'Adresse e-mail invalide' }

    return { ok: true, data: { ...rest, email } }
}
