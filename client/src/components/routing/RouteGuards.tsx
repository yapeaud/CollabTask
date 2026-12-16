import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '../../hooks/useAuth'
import { FullPageSpinner } from '../ui/Spinner'

/**
 * Routes réservées aux utilisateurs connectés.
 * Pendant la restauration de la session (au chargement), affiche un indicateur
 * au lieu de rediriger trop tôt vers la connexion.
 */
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageSpinner />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

/**
 * Routes réservées aux visiteurs (connexion, inscription...) :
 * un utilisateur déjà connecté est renvoyé vers l'accueil.
 */
export function GuestRoute() {
  const { status } = useAuth()

  if (status === 'loading') return <FullPageSpinner />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}
