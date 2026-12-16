/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL de l'API (vide en développement : le proxy Vite transmet /api) */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
