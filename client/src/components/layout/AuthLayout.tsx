import type { ReactNode } from 'react'
import { CircleCheckBig, ShieldCheck, Users } from 'lucide-react'

import { Logo } from '../Logo'

interface AuthLayoutProps {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

const FEATURES = [
  { icon: Users, text: 'Invitez votre équipe et attribuez des rôles précis' },
  { icon: CircleCheckBig, text: 'Suivez chaque tâche, de sa création à sa réalisation' },
  { icon: ShieldCheck, text: 'Vos projets restent visibles uniquement par leurs membres' },
]

/**
 * Mise en page des écrans d'authentification :
 * panneau aux couleurs du logo à gauche (grand écran), formulaire à droite.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen">
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-navy-900 p-12 text-white lg:flex">
        {/* Halo bleu rappelant l'anneau du logo */}
        <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 size-96 rounded-full bg-brand-600/10 blur-3xl" />

        <Logo className="relative w-64 shadow-2xl shadow-black/40 ring-1 ring-white/10" />

        <div className="relative">
          <p className="text-3xl font-bold leading-tight">
            Planifiez<span className="text-accent-500">.</span> Collaborez
            <span className="text-success-500">.</span> Accomplissez
            <span className="text-brand-500">.</span>
          </p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-navy-100">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand-400" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-navy-300">© {new Date().getFullYear()} CollabTask</p>
      </aside>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Logo className="mx-auto mb-10 w-56 lg:hidden" />

          <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-600">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-8 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
