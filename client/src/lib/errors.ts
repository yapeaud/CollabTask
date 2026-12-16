import { isAxiosError } from 'axios'

import type { ApiErrorBody } from '../types/api'

export interface ApiError {
  /** Code stable renvoyé par l'API (ex : INVALID_CREDENTIALS), à utiliser pour la logique */
  code?: string
  /** Message à afficher à l'utilisateur */
  message: string
  /** Erreurs par champ (VALIDATION_ERROR) : { email: "Email invalide" } */
  fieldErrors: Record<string, string>
  status?: number
}

/**
 * Transforme n'importe quelle erreur (axios, réseau, autre) en un format unique.
 */
export function toApiError(error: unknown, fallback = 'Une erreur est survenue, veuillez réessayer'): ApiError {
  if (isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) {
      return { message: 'Impossible de joindre le serveur. Vérifiez votre connexion.', fieldErrors: {} }
    }

    const body = error.response.data?.error
    const fieldErrors: Record<string, string> = {}
    for (const detail of body?.details ?? []) {
      // On garde le premier message de chaque champ
      fieldErrors[detail.path] ??= detail.message
    }

    return {
      code: body?.code,
      message: body?.message ?? fallback,
      fieldErrors,
      status: error.response.status,
    }
  }

  return { message: fallback, fieldErrors: {} }
}
