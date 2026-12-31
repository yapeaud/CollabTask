import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { CheckSquare, FolderPlus, MailWarning, Users } from 'lucide-react'
import toast from 'react-hot-toast'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { RoleBadge } from '../../components/ui/RoleBadge'
import { Spinner } from '../../components/ui/Spinner'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { toApiError } from '../../lib/errors'
import * as projectService from '../../services/projectService'
import type { ProjectListItem } from '../../types/api'

export function DashboardPage() {
  useDocumentTitle('Mes projets')
  const { user } = useAuth()
  const verified = Boolean(user?.emailVerifiedAt)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Mes projets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Bonjour {user?.name ?? user?.email}, voici les projets auxquels vous participez.
          </p>
        </div>
      </div>

      <div className="mt-8">
        {verified ? (
          <ProjectList />
        ) : (
          // Les projets exigent un email vérifié : inutile d'appeler l'API avant
          <EmptyState
            icon={<MailWarning className="size-6 text-accent-600" />}
            title="Confirmez votre adresse email"
            text="Vos projets seront accessibles dès que vous aurez cliqué sur le lien reçu par email."
          />
        )}
      </div>
    </div>
  )
}

function ProjectList() {
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>()

  useEffect(() => {
    let cancelled = false
    projectService
      .listProjects()
      .then((list) => !cancelled && setProjects(list))
      .catch((error) => !cancelled && setLoadError(toApiError(error).message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-7 text-brand-600" />
      </div>
    )
  }
  if (loadError) return <Alert tone="error">{loadError}</Alert>

  return (
    <>
      <CreateProjectForm onCreated={(project) => setProjects((list) => [project, ...list])} />

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderPlus className="size-6 text-brand-600" />}
          title="Aucun projet pour l'instant"
          text="Créez votre premier projet ci-dessus, ou demandez à un collègue de vous y inviter."
        />
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </ul>
      )}
    </>
  )
}

function ProjectCard({ project }: { project: ProjectListItem }) {
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-navy-900">{project.name}</h2>
        <RoleBadge role={project.myRole} />
      </div>
      <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">
        {project.description || <span className="italic text-slate-400">Pas de description</span>}
      </p>
      <div className="mt-4 flex gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Users className="size-3.5" aria-hidden="true" />
          {project.membersCount} membre{project.membersCount > 1 ? 's' : ''}
        </span>
        <span className="flex items-center gap-1.5">
          <CheckSquare className="size-3.5" aria-hidden="true" />
          {project.tasksCount} tâche{project.tasksCount > 1 ? 's' : ''}
        </span>
      </div>
    </li>
  )
}

function CreateProjectForm({ onCreated }: { onCreated: (project: ProjectListItem) => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Le nom est obligatoire')
      return
    }
    setError(undefined)
    setLoading(true)
    try {
      const project = await projectService.createProject({ name: name.trim() })
      // Le créateur est le seul membre d'un projet neuf
      onCreated({ ...project, membersCount: 1, tasksCount: 0 })
      setName('')
      toast.success(`Projet « ${project.name} » créé`)
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.fieldErrors.name ?? apiError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:flex-row sm:items-start">
      <Input
        label="Nouveau projet"
        placeholder="Ex : Refonte du site web"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={error}
        maxLength={100}
        className="flex-1"
      />
      <Button type="submit" loading={loading} className="sm:mt-7">
        <FolderPlus className="size-4" aria-hidden="true" />
        Créer
      </Button>
    </form>
  )
}

 export function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="mt-6 flex flex-col items-center rounded-xl border-2 border-dashed border-slate-200 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-slate-100">{icon}</div>
      <h2 className="mt-4 font-semibold text-navy-900">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-slate-600">{text}</p>
    </div>
  )
}
