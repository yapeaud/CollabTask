// Règles de validation identiques à celles du serveur (server/src/validators/auth.schemas.ts),
// pour afficher les erreurs avant même d'envoyer le formulaire.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return "L'email est obligatoire"
  if (!EMAIL_PATTERN.test(email.trim())) return 'Email invalide'
  return undefined
}

export function validateNewPassword(password: string): string | undefined {
  if (password.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères'
  if (new TextEncoder().encode(password).length > 72) return 'Le mot de passe ne doit pas dépasser 72 octets'
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre'
  }
  return undefined
}

/**
 * Supprime les entrées vides : un objet vide signifie « formulaire valide ».
 */
export function compactErrors(errors: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] => Boolean(entry[1])),
  )
}
