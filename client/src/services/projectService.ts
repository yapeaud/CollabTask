import { api } from '../lib/api'
import type { Project, ProjectListItem } from '../types/api'

export async function listProjects(): Promise<ProjectListItem[]> {
  const { data } = await api.get<{ projects: ProjectListItem[] }>('/projects')
  return data.projects
}

export async function createProject(input: { name: string; description?: string }): Promise<Project> {
  const { data } = await api.post<{ project: Project }>('/projects', input)
  return data.project
}
