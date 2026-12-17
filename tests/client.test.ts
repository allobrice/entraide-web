import { describe, expect, it } from 'vitest'
import { ApiError, createApiClient, type ApiClient } from '../src/api/client.ts'

interface Call {
  method: string
  url: string
  body: unknown
  headers: Record<string, string>
}

function recordingClient(status = 200, payload: unknown = {}) {
  const calls: Call[] = []
  const fetchFn: typeof fetch = (input, init) => {
    calls.push({
      method: init?.method ?? 'GET',
      url: String(input),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    })
    return Promise.resolve(new Response(JSON.stringify(payload), { status }))
  }
  const client = createApiClient({ baseUrl: 'http://api', userId: 'u-alice' }, fetchFn)
  return { client, calls }
}

describe('client API : routes du contrat 0.2.0', () => {
  it.each<[string, (c: ApiClient) => Promise<unknown>, string, string, unknown]>([
    ['me', (c) => c.me(), 'GET', '/users/me', undefined],
    ['getUser', (c) => c.getUser('u-bruno'), 'GET', '/users/u-bruno', undefined],
    ['listItems', (c) => c.listItems('garden'), 'GET', '/items?category=garden', undefined],
    ['getItem', (c) => c.getItem('i-1'), 'GET', '/items/i-1', undefined],
    ['requestLoan', (c) => c.requestLoan('i-1', { startDate: '2026-12-20', endDate: '2026-12-22', message: 'Merci' }), 'POST', '/items/i-1/loans', { startDate: '2026-12-20', endDate: '2026-12-22', message: 'Merci' }],
    ['listLoans', (c) => c.listLoans('borrower'), 'GET', '/loans?role=borrower', undefined],
    ['getLoan', (c) => c.getLoan('l-1'), 'GET', '/loans/l-1', undefined],
    ['acceptLoan', (c) => c.acceptLoan('l-1'), 'POST', '/loans/l-1/accept', undefined],
    ['refuseLoan', (c) => c.refuseLoan('l-1', 'Indisponible'), 'POST', '/loans/l-1/refuse', { reason: 'Indisponible' }],
    ['refuseLoan sans motif', (c) => c.refuseLoan('l-1'), 'POST', '/loans/l-1/refuse', {}],
    ['cancelLoan', (c) => c.cancelLoan('l-1'), 'POST', '/loans/l-1/cancel', undefined],
    ['handOverLoan', (c) => c.handOverLoan('l-1'), 'POST', '/loans/l-1/hand-over', undefined],
    ['returnLoan', (c) => c.returnLoan('l-1'), 'POST', '/loans/l-1/return', undefined],
    ['requestExtension', (c) => c.requestExtension('l-1'), 'POST', '/loans/l-1/extension', undefined],
    ['acceptExtension', (c) => c.acceptExtension('l-1'), 'POST', '/loans/l-1/extension/accept', undefined],
    ['refuseExtension', (c) => c.refuseExtension('l-1'), 'POST', '/loans/l-1/extension/refuse', undefined],
    ['listLoanReviews', (c) => c.listLoanReviews('l-1'), 'GET', '/loans/l-1/reviews', undefined],
    ['createReview', (c) => c.createReview('l-1', { rating: 5, comment: 'Parfait' }), 'POST', '/loans/l-1/reviews', { rating: 5, comment: 'Parfait' }],
  ])('%s', async (_name, call, method, path, body) => {
    const { client, calls } = recordingClient()
    await call(client)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ method, url: `http://api${path}`, body })
    expect(calls[0]?.headers['X-User-Id']).toBe('u-alice')
  })

  it("convertit la réponse d'erreur en ApiError", async () => {
    const { client } = recordingClient(409, { error: { code: 'CONFLICT', message: 'Dates prises' } })
    const error: unknown = await client.requestLoan('i-1', { startDate: '2026-12-20', endDate: '2026-12-21' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Dates prises' })
  })
})
