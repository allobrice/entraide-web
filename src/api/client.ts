import type {
  ApiErrorBody,
  Item,
  ItemCategory,
  ItemDetail,
  Loan,
  LoanDetail,
  LoanRequestInput,
  LoanReviews,
  LoanRole,
  Review,
  ReviewInput,
  User,
  UserProfile,
} from './types.ts'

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

type LoanResponse = { loan: Loan }

/** Client de entraide-api : `fetch` + en-tête X-User-Id. */
export function createApiClient(config: ApiConfig, fetchFn: typeof fetch = fetch) {
  async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'X-User-Id': config.userId }
    const init: RequestInit = { method, headers }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
    const res = await fetchFn(`${config.baseUrl}${path}`, init)
    const payload: unknown = await res.json().catch(() => null)
    if (!res.ok) {
      if (isApiErrorBody(payload))
        throw new ApiError(res.status, payload.error.code, payload.error.message)
      throw new ApiError(res.status, 'UNKNOWN', `Réponse ${res.status}`)
    }
    return payload as T
  }

  const get = <T>(path: string) => request<T>('GET', path)
  const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body)
  const loanPath = (id: string, action = '') => `/loans/${encodeURIComponent(id)}${action}`

  return {
    me: () => get<{ user: User }>('/users/me'),
    getUser: (id: string) => get<UserProfile>(`/users/${encodeURIComponent(id)}`),
    listItems: (category?: ItemCategory) =>
      get<{ items: Item[] }>(category === undefined ? '/items' : `/items?category=${category}`),
    getItem: (id: string) => get<ItemDetail>(`/items/${encodeURIComponent(id)}`),

    requestLoan: (itemId: string, input: LoanRequestInput) =>
      post<LoanResponse>(`/items/${encodeURIComponent(itemId)}/loans`, input),
    listLoans: (role: LoanRole) => get<{ loans: Loan[] }>(`/loans?role=${role}`),
    getLoan: (id: string) => get<LoanDetail>(loanPath(id)),
    acceptLoan: (id: string) => post<LoanResponse>(loanPath(id, '/accept')),
    refuseLoan: (id: string, reason?: string) =>
      post<LoanResponse>(loanPath(id, '/refuse'), reason === undefined ? {} : { reason }),
    cancelLoan: (id: string) => post<LoanResponse>(loanPath(id, '/cancel')),
    handOverLoan: (id: string) => post<LoanResponse>(loanPath(id, '/hand-over')),
    returnLoan: (id: string) => post<LoanResponse>(loanPath(id, '/return')),
    requestExtension: (id: string) => post<LoanResponse>(loanPath(id, '/extension')),
    acceptExtension: (id: string) => post<LoanResponse>(loanPath(id, '/extension/accept')),
    refuseExtension: (id: string) => post<LoanResponse>(loanPath(id, '/extension/refuse')),

    listLoanReviews: (id: string) => get<LoanReviews>(loanPath(id, '/reviews')),
    createReview: (id: string, input: ReviewInput) =>
      post<{ review: Review }>(loanPath(id, '/reviews'), input),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
