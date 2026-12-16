import type { ApiErrorBody, Item, ItemCategory, User } from './types.ts'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface ApiConfig {
  baseUrl: string
  userId: string
}

export function defaultConfig(): ApiConfig {
  return {
    baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
    userId: import.meta.env.VITE_USER_ID ?? 'u-alice',
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null && 'error' in value
}

/** Client minimal de entraide-api : `fetch` + en-tête X-User-Id. */
export function createApiClient(config: ApiConfig, fetchFn: typeof fetch = fetch) {
  async function get<T>(path: string): Promise<T> {
    const res = await fetchFn(`${config.baseUrl}${path}`, {
      headers: { 'X-User-Id': config.userId },
    })
    const body: unknown = await res.json()
    if (!res.ok) {
      if (isApiErrorBody(body)) throw new ApiError(res.status, body.error.code, body.error.message)
      throw new ApiError(res.status, 'UNKNOWN', `Réponse ${res.status}`)
    }
    return body as T
  }

  return {
    me: () => get<{ user: User }>('/users/me'),
    listItems: (category?: ItemCategory) =>
      get<{ items: Item[] }>(category === undefined ? '/items' : `/items?category=${category}`),
    getItem: (id: string) =>
      get<{ item: Item; owner: User }>(`/items/${encodeURIComponent(id)}`),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
