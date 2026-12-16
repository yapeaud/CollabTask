import type { ProjectRole } from '../../types/api'

const ROLES: Record<ProjectRole, { label: string; className: string }> = {
  OWNER: { label: 'Propriétaire', className: 'bg-navy-900 text-white' },
  MANAGER: { label: 'Responsable', className: 'bg-brand-100 text-brand-800' },
  MEMBER: { label: 'Membre', className: 'bg-success-100 text-success-700' },
  VIEWER: { label: 'Lecteur', className: 'bg-slate-100 text-slate-700' },
}

export function RoleBadge({ role }: { role: ProjectRole }) {
  const { label, className } = ROLES[role]
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>{label}</span>
}
