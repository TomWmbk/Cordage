'use client'

import { useState } from 'react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, Inbox, LayoutDashboard, Menu, Package, Send, Settings, UserRound, Users, X } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { ThemeToggle } from './theme-toggle'
import { AccountMenu } from './account-menu'
import { cn } from '@/lib/utils'
import { BrandLockup } from './brand-mark'

const stringerLinks = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/clients', label: 'Clients', icon: Users },
    { href: '/demandes', label: 'Demandes', icon: Inbox },
    { href: '/stock', label: 'Stock', icon: Package },
    { href: '/stats', label: 'Stats', icon: BarChart3 },
    { href: '/settings', label: 'Paramètres', icon: Settings },
]

const playerLinks = [
    { href: '/player', label: 'Mon espace', icon: UserRound },
    { href: '/player/demande', label: 'Demander un cordage', icon: Send },
]

export function Header({ username, isPlayer }: { username: string; isPlayer: boolean }) {
    const { data: session } = useSession()
    const pathname = usePathname()
    const [mobileMenu, setMobileMenu] = useState({ pathname, open: false })
    if (mobileMenu.pathname !== pathname) {
        setMobileMenu({ pathname, open: false })
    }
    const menuOpen = mobileMenu.pathname === pathname && mobileMenu.open
    const links = isPlayer ? playerLinks : stringerLinks

    return (
        <header className="sticky top-0 z-50 border-b border-ink/10 bg-canvas/92 backdrop-blur-xl dark:border-white/10">
            <div className="mx-auto flex min-h-17 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                <Link href="/" className="shrink-0 text-ink transition-opacity hover:opacity-65 dark:text-white" aria-label="Atelier Cordage — accueil">
                    <span className="sm:hidden lg:inline xl:hidden"><BrandLockup compact /></span>
                    <span className="hidden sm:inline lg:hidden xl:inline"><BrandLockup /></span>
                </Link>

                <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
                    {links.map(({ href, label, icon: Icon }) => (
                        <Link
                            key={href}
                            href={href}
                            aria-current={isActive(pathname, href) ? 'page' : undefined}
                            className={cn(
                                'relative inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-sm font-semibold transition-colors after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:origin-left after:bg-acid after:transition-transform',
                                isActive(pathname, href)
                                    ? 'text-ink after:scale-x-100 dark:text-white'
                                    : 'text-muted after:scale-x-0 hover:text-ink dark:hover:text-white'
                            )}
                        >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {label}
                            <LinkProgress />
                        </Link>
                    ))}
                </nav>

                <div className="flex shrink-0 items-center gap-2">
                    <ThemeToggle />
                    <AccountMenu username={session?.user?.name ?? username} isPlayer={isPlayer} />
                    <button
                        type="button"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line bg-surface-strong text-ink transition-colors hover:border-ink lg:hidden dark:text-white dark:hover:border-acid"
                        aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                        aria-expanded={menuOpen}
                        aria-controls="mobile-navigation"
                        onClick={() => setMobileMenu({ pathname, open: !menuOpen })}
                    >
                        {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
            </div>

            {menuOpen && (
                <nav id="mobile-navigation" aria-label="Navigation mobile" className="border-t border-line bg-surface px-4 py-3 lg:hidden">
                    <div className={cn("mx-auto grid max-w-6xl gap-1", isPlayer ? "grid-cols-2" : "grid-cols-3 sm:grid-cols-6")}>
                        {links.map(({ href, label, icon: Icon }) => (
                            <Link
                                key={href}
                                href={href}
                                onNavigate={() => { if (pathname === href) setMobileMenu({ pathname, open: false }) }}
                                aria-current={isActive(pathname, href) ? 'page' : undefined}
                                className={cn(
                                    'relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-sm border px-2 py-2 text-xs font-semibold transition-colors',
                                    isActive(pathname, href)
                                        ? 'border-ink bg-ink text-white dark:border-foreground dark:bg-foreground dark:text-background'
                                        : 'border-transparent text-muted hover:border-line hover:text-ink dark:hover:text-white'
                                )}
                            >
                                <Icon className="h-5 w-5" aria-hidden="true" />
                                {label}
                                <LinkProgress />
                            </Link>
                        ))}
                    </div>
                </nav>
            )}
        </header>
    )
}

function LinkProgress() {
    const { pending } = useLinkStatus()
    if (!pending) return null
    return <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-0.5 bg-acid motion-safe:animate-pulse" />
}

function isActive(pathname: string, href: string) {
    // « Mon espace » (/player) ne reste pas actif sur ses sous-pages.
    return pathname === href || (href !== '/player' && pathname.startsWith(`${href}/`))
}
