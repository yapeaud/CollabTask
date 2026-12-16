import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import { AuthLayout } from '../../components/layout/AuthLayout'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { toApiError } from '../../lib/errors'
import { compactErrors, validateEmail, validateNewPassword } from '../../lib/validation'

export function RegisterPage() {
  useDocumentTitle('Créer un compte')
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [loading, setLoading] = useState(false)

  const update = (field: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)

    const clientErrors = compactErrors({
      email: validateEmail(form.email),
      password: validateNewPassword(form.password),
      confirm: form.confirm === form.password ? undefined : 'Les mots de passe ne correspondent pas',
    })
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setLoading(true)
    try {
      await register({ email: form.email, password: form.password, name: form.name.trim() || undefined })
      toast.success('Compte créé ! Confirmez votre adresse grâce au lien reçu par email.', { duration: 6000 })
      navigate('/', { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === 'EMAIL_ALREADY_USED') {
        setErrors({ email: apiError.message })
      } else if (Object.keys(apiError.fieldErrors).length > 0) {
        setErrors(apiError.fieldErrors)
      } else {
        setFormError(apiError.message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Créer un compte"
      subtitle="Quelques secondes suffisent pour démarrer votre premier projet."
      footer={
        <>
          Déjà inscrit ?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert tone="error">{formError}</Alert>}

        <Input
          label="Nom (facultatif)"
          autoComplete="name"
          autoFocus
          value={form.name}
          onChange={update('name')}
          error={errors.name}
          maxLength={100}
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
        />
        <Input
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
          hint="Au moins 8 caractères, dont une lettre et un chiffre."
        />
        <Input
          label="Confirmer le mot de passe"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={update('confirm')}
          error={errors.confirm}
        />

        <Button type="submit" fullWidth loading={loading}>
          Créer mon compte
        </Button>
      </form>
    </AuthLayout>
  )
}
