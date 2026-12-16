import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { AuthLayout } from '../../components/layout/AuthLayout'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { toApiError } from '../../lib/errors'
import { validateEmail } from '../../lib/validation'
import * as authService from '../../services/authService'

const backToLogin = (
  <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700">
    <ArrowLeft className="size-4" aria-hidden="true" />
    Retour à la connexion
  </Link>
)

export function ForgotPasswordPage() {
  useDocumentTitle('Mot de passe oublié')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [sentMessage, setSentMessage] = useState<string>()
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)

    const emailError = validateEmail(email)
    setError(emailError)
    if (emailError) return

    setLoading(true)
    try {
      // La réponse est la même que le compte existe ou non (sécurité)
      setSentMessage(await authService.forgotPassword(email))
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }

  if (sentMessage) {
    return (
      <AuthLayout title="Vérifiez vos emails" footer={backToLogin}>
        <Alert tone="success">
          {sentMessage}. Le lien est valable 1 heure. Pensez à regarder dans vos courriers indésirables.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Mot de passe oublié"
      subtitle="Indiquez votre email : nous vous enverrons un lien pour choisir un nouveau mot de passe."
      footer={backToLogin}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <Button type="submit" fullWidth loading={loading}>
          Envoyer le lien
        </Button>
      </form>
    </AuthLayout>
  )
}
