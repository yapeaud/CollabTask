import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { AuthLayout } from '../../components/layout/AuthLayout'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useUrlToken } from '../../hooks/useUrlToken'
import { toApiError } from '../../lib/errors'
import * as authService from '../../services/authService'
import type { User } from '../../types/api'

type State = { step: 'verifying' } | { step: 'success'; verified: User } | { step: 'error'; message: string }

export function VerifyEmailPage() {
  useDocumentTitle("Vérification de l'email")
  const token = useUrlToken()
  const { status, user, setUser } = useAuth()
  const [state, setState] = useState<State>(
    token ? { step: 'verifying' } : { step: 'error', message: 'Lien incomplet : aucun token trouvé.' },
  )
  // Un lien ne sert qu'une fois : on n'envoie la requête qu'une seule fois
  // (React StrictMode exécute les effets deux fois en développement)
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true

    authService
      .verifyEmail(token)
      .then((verified) => setState({ step: 'success', verified }))
      .catch((error) => {
        const apiError = toApiError(error)
        setState({
          step: 'error',
          message:
            apiError.code === 'INVALID_OR_EXPIRED_TOKEN'
              ? 'Ce lien est invalide, a déjà servi ou a expiré (validité : 24 heures).'
              : apiError.message,
        })
      })
  }, [token])

  // Met à jour l'utilisateur connecté s'il s'agit du même compte (fait disparaître le bandeau),
  // y compris si la session a été restaurée après la vérification
  useEffect(() => {
    if (state.step === 'success' && user?.id === state.verified.id && !user.emailVerifiedAt) {
      setUser(state.verified)
    }
  }, [state, user, setUser])

  const continueLink =
    status === 'authenticated' ? (
      <Link to="/" className="font-semibold text-brand-600 hover:text-brand-700">
        Accéder à mes projets
      </Link>
    ) : (
      <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
        Se connecter
      </Link>
    )

  if (state.step === 'verifying') {
    return (
      <AuthLayout title="Vérification en cours">
        <div className="flex items-center gap-3 text-slate-600">
          <Spinner className="size-5 text-brand-600" />
          Nous confirmons votre adresse email…
        </div>
      </AuthLayout>
    )
  }

  if (state.step === 'success') {
    return (
      <AuthLayout title="Adresse email confirmée" footer={continueLink}>
        <Alert tone="success">Merci ! Votre adresse email est vérifiée : vous avez accès à tous vos projets.</Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Vérification impossible" footer={continueLink}>
      <Alert tone="error">
        {state.message}{' '}
        {status === 'authenticated'
          ? 'Utilisez le bouton « Renvoyer l’email » en haut de vos projets pour recevoir un nouveau lien.'
          : 'Connectez-vous pour recevoir un nouveau lien.'}
      </Alert>
    </AuthLayout>
  )
}
