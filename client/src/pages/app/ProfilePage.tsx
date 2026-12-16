import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, MailWarning, MonitorSmartphone } from 'lucide-react'
import toast from 'react-hot-toast'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { toApiError } from '../../lib/errors'
import { compactErrors, validateNewPassword } from '../../lib/validation'
import * as authService from '../../services/authService'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })

export function ProfilePage() {
  useDocumentTitle('Mon profil')
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">Mon profil</h1>

      <Card title="Informations">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <Field label="Nom" value={user.name ?? '—'} />
          <Field
            label="Email"
            value={
              <span className="flex items-center gap-1.5">
                {user.email}
                {user.emailVerifiedAt ? (
                  <BadgeCheck className="size-4 text-success-600" aria-label="Email vérifié" />
                ) : (
                  <MailWarning className="size-4 text-accent-600" aria-label="Email non vérifié" />
                )}
              </span>
            }
          />
          <Field label="Rôle" value={user.role === 'ADMIN' ? 'Administrateur' : 'Utilisateur'} />
          <Field label="Membre depuis le" value={dateFormat.format(new Date(user.createdAt))} />
        </dl>
      </Card>

      <ChangePasswordCard />
      <SessionsCard />
    </div>
  )
}

function ChangePasswordCard() {
  const { applySession } = useAuth()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)

    const clientErrors = compactErrors({
      currentPassword: form.currentPassword ? undefined : 'Le mot de passe actuel est obligatoire',
      newPassword:
        validateNewPassword(form.newPassword) ??
        (form.newPassword === form.currentPassword ? "Le nouveau mot de passe doit être différent de l'actuel" : undefined),
      confirm: form.confirm === form.newPassword ? undefined : 'Les mots de passe ne correspondent pas',
    })
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setLoading(true)
    try {
      // Le serveur ferme les autres sessions et renvoie de nouveaux tokens pour celle-ci
      applySession(await authService.changePassword(form.currentPassword, form.newPassword))
      setForm({ currentPassword: '', newPassword: '', confirm: '' })
      toast.success('Mot de passe modifié. Vos autres appareils ont été déconnectés.')
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === 'INVALID_CURRENT_PASSWORD') setErrors({ currentPassword: apiError.message })
      else if (Object.keys(apiError.fieldErrors).length > 0) setErrors(apiError.fieldErrors)
      else setFormError(apiError.message)
    } finally {
      setLoading(false)
    }
  }

  const update = (field: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [field]: value }))

  return (
    <Card title="Mot de passe" description="Après le changement, vos autres appareils seront déconnectés.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Input
          label="Mot de passe actuel"
          type="password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={(e) => update('currentPassword')(e.target.value)}
          error={errors.currentPassword}
        />
        <Input
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          value={form.newPassword}
          onChange={(e) => update('newPassword')(e.target.value)}
          error={errors.newPassword}
          hint="Au moins 8 caractères, dont une lettre et un chiffre."
        />
        <Input
          label="Confirmer le nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => update('confirm')(e.target.value)}
          error={errors.confirm}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={loading}>
            Changer le mot de passe
          </Button>
        </div>
      </form>
    </Card>
  )
}

function SessionsCard() {
  const { logoutAll } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  async function handleLogoutAll() {
    if (!window.confirm('Se déconnecter de tous les appareils, y compris celui-ci ?')) return
    setLoading(true)
    try {
      await logoutAll()
      toast.success('Vous êtes déconnecté de tous vos appareils')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(toApiError(error).message)
      setLoading(false)
    }
  }

  return (
    <Card
      title="Sessions"
      description="Un appareil perdu ou un doute sur la sécurité de votre compte ? Fermez toutes vos sessions."
    >
      <Button variant="secondary" onClick={handleLogoutAll} loading={loading}>
        <MonitorSmartphone className="size-4" aria-hidden="true" />
        Se déconnecter de tous les appareils
      </Button>
    </Card>
  )
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-navy-900">{value}</dd>
    </div>
  )
}
