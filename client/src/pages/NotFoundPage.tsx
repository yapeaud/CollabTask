import { Link } from 'react-router-dom'

import { Logo } from '../components/Logo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page introuvable')
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo className="w-48" />
      <p className="mt-10 text-6xl font-bold text-brand-600">404</p>
      <h1 className="mt-3 text-xl font-semibold text-navy-900">Cette page n'existe pas</h1>
      <p className="mt-2 text-sm text-slate-600">Le lien est peut-être erroné, ou la page a été déplacée.</p>
      <Link
        to="/"
        className="mt-8 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        Retour à l'accueil
      </Link>
    </div>
  )
}
