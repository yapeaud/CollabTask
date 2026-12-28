import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FolderKanban, LogOut, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'

import { useAuth } from '../../hooks/useAuth'
import { EmailVerificationBanner } from '../EmailVerificationBanner'
import { Logo } from '../Logo'

const NAV = [
  { to: '/', label: 'Projets', icon: FolderKanban, end: true },
  { to: '/profile', label: 'Mon profil', icon: UserRound, end: false },
]

/**
 * Mise en page des écrans connectés : barre de navigation aux couleurs du logo.
 */
export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    toast.success('Vous êtes déconnecté')
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" aria-label="Accueil CollabTask">
            <Logo className="w-32" />
          </Link>

          <nav className="flex flex-1 items-center gap-1">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-navy-200 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm leading-tight md:block">
              <p className="font-medium">{user?.name ?? user?.email}</p>
              {user?.role === 'ADMIN' && <p className="text-xs text-accent-400">Administrateur</p>}
            </div>
            <button>
              
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-navy-200 hover:bg-white/5 hover:text-white"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <EmailVerificationBanner />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
