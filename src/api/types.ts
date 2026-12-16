// Types repris de openapi.yaml (entraide-api). À tenir alignés sur le contrat.
export interface User {
  id: string
  displayName: string
  neighborhood: string
}

export type ItemCategory = 'tools' | 'garden' | 'kitchen' | 'leisure' | 'kids'

export interface Item {
  id: string
  ownerId: string
  title: string
  description: string
  category: ItemCategory
  createdAt: string
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}
