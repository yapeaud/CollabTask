// Types des réponses de l'API (voir http://localhost:3000/api/docs)

export type Role = 'USER' | 'ADMIN'

export type ProjectRole = 'OWNER' | 'MANAGER' | 'MEMBER' | 'VIEWER'

export interface User {
  id: string
  email: string
  name: string | null
  role: Role
  emailVerifiedAt: string | null
  createdAt: string
}

export interface AuthResponse {
  user: User
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
}

export interface Project {
  id: string
  name: string
  description: string | null
  createdAt: string
  updatedAt: string
  myRole: ProjectRole
}

export interface ProjectListItem extends Project {
  membersCount: number
  tasksCount: number
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: Array<{ path: string; message: string }>
  }
}

export interface NotificationItem {
  author: string
  createdAt: Date
  id: string
  isRead:boolean
  message:string
  projectId:string
  projectName:string
}
