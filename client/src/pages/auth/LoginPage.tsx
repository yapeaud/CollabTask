import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import toast from 'react-hot-toast'

import { AuthLayout } from '../../components/layout/AuthLayout'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { toApiError } from '../../lib/errors'
import { compactErrors, validateEmail } from '../../lib/validation'

export function LoginPage() {
  useDocumentTitle('Connexion')
  const { login } = useAuth()
  const navigate = useNavigate()
  // Page demandée avant la redirection vers la connexion
  const from = (useLocation().state as { from?: Location } | null)?.from

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)

    const clientErrors = compactErrors({
      email: validateEmail(email),
      password: password ? undefined : 'Le mot de passe est obligatoire',
    })
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setLoading(true)
    try {
      const user = await login(email, password)
      toast.success(`Bienvenue${user.name ? ` ${user.name}` : ''} !`)
      navigate(from ? `${from.pathname}${from.search}` : '/', { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      setErrors(apiError.fieldErrors)
      // INVALID_CREDENTIALS, TOO_MANY_ATTEMPTS... : message global
      if (Object.keys(apiError.fieldErrors).length === 0) setFormError(apiError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Connexion"
      subtitle="Retrouvez vos projets et votre équipe."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
            Créer un compte
          </Link>
        </>
      }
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
          error={errors.email}
        />

        <Input
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          labelAside={
            <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Mot de passe oublié ?
            </Link>
          }
        />

        <Button type="submit" fullWidth loading={loading}>
          Se connecter
        </Button>
      </form>
    </AuthLayout>
  )
}
