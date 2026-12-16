import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import { AuthLayout } from '../../components/layout/AuthLayout'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useUrlToken } from '../../hooks/useUrlToken'
import { toApiError } from '../../lib/errors'
import { compactErrors, validateNewPassword } from '../../lib/validation'
import * as authService from '../../services/authService'

const requestNewLink = (
  <Link to="/forgot-password" className="font-semibold underline underline-offset-2">
    Demander un nouveau lien
  </Link>
)

export function ResetPasswordPage() {
  useDocumentTitle('Nouveau mot de passe')
  const token = useUrlToken()
  const { status, logout } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [linkInvalid, setLinkInvalid] = useState(!token)
  const [formError, setFormError] = useState<string>()
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)

    const clientErrors = compactErrors({
      newPassword: validateNewPassword(password),
      confirm: confirm === password ? undefined : 'Les mots de passe ne correspondent pas',
    })
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0 || !token) return

    setLoading(true)
    try {
      await authService.resetPassword(token, password)
      // Toutes les sessions ont été fermées par le serveur, y compris celle-ci
      if (status === 'authenticated') await logout()
      toast.success('Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.', { duration: 6000 })
      navigate('/login', { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === 'INVALID_OR_EXPIRED_TOKEN') setLinkInvalid(true)
      else if (apiError.fieldErrors.newPassword) setErrors(apiError.fieldErrors)
      else setFormError(apiError.message)
    } finally {
      setLoading(false)
    }
  }

  if (linkInvalid) {
    return (
      <AuthLayout title="Lien invalide" footer={<Link to="/login" className="font-semibold text-brand-600">Retour à la connexion</Link>}>
        <Alert tone="error">
          Ce lien de réinitialisation est invalide, a déjà servi ou a expiré (validité : 1 heure). {requestNewLink}
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Nouveau mot de passe" subtitle="Choisissez le mot de passe que vous utiliserez désormais.">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Input
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.newPassword}
          hint="Au moins 8 caractères, dont une lettre et un chiffre."
        />
        <Input
          label="Confirmer le mot de passe"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <Button type="submit" fullWidth loading={loading}>
          Enregistrer le mot de passe
        </Button>
      </form>
    </AuthLayout>
  )
}
