import { useState } from 'react'
import { MailWarning } from 'lucide-react'
import toast from 'react-hot-toast'

import { useAuth } from '../hooks/useAuth'
import { toApiError } from '../lib/errors'
import * as authService from '../services/authService'

/**
 * Bandeau affiché tant que l'email n'est pas vérifié :
 * les projets restent inaccessibles (403 EMAIL_NOT_VERIFIED) jusqu'à la vérification.
 */
export function EmailVerificationBanner() {
  const { user } = useAuth()
  const [sending, setSending] = useState(false)

  if (!user || user.emailVerifiedAt) return null

  async function resend() {
    setSending(true)
    try {
      await authService.resendVerification()
      toast.success(`Un nouveau lien a été envoyé à ${user!.email}`)
    } catch (error) {
      toast.error(toApiError(error).message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="border-b border-accent-100 bg-accent-50">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm text-accent-800 sm:px-6">
        <MailWarning className="size-5 shrink-0 text-accent-600" aria-hidden="true" />
        <p className="flex-1">
          Confirmez votre adresse <strong>{user.email}</strong> pour accéder à vos projets. Le lien est dans l'email
          que nous vous avons envoyé.
        </p>
        <button
          type="button"
          onClick={resend}
          disabled={sending}
          className="font-semibold underline underline-offset-2 hover:text-accent-700 disabled:opacity-60"
        >
          {sending ? 'Envoi…' : "Renvoyer l'email"}
        </button>
      </div>
    </div>
  )
}
