import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Lit le paramètre ?token= d'un lien reçu par email, puis le retire de l'URL
 * (il ne reste ni dans la barre d'adresse, ni dans l'historique du navigateur).
 */
export function useUrlToken(): string | null {
  const [searchParams, setSearchParams] = useSearchParams()
  // Lu une seule fois, au premier rendu : reste disponible après le nettoyage de l'URL
  const [token] = useState(() => searchParams.get('token'))

  useEffect(() => {
    if (searchParams.has('token')) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  return token
}
