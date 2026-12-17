import { ApiError, type ApiClient } from '../src/api/client.ts'
import type { Item, Loan, LoanStatus, Rating, Review, User } from '../src/api/types.ts'
import { addDays, daysBetween, EXTENSION_DAYS, MAX_LOAN_DAYS, todayUtc } from '../src/components/dates.ts'

export const alice: User = { id: 'u-alice', displayName: 'Alice', neighborhood: 'Croix-Rousse' }
export const bruno: User = { id: 'u-bruno', displayName: 'Bruno', neighborhood: 'Guillotière' }
export const chloe: User = { id: 'u-chloe', displayName: 'Chloé', neighborhood: 'Part-Dieu' }

export const perceuse: Item = {
  id: 'i-perceuse',
  ownerId: 'u-alice',
  title: 'Perceuse-visseuse',
  description: 'Avec deux batteries.',
  category: 'tools',
  createdAt: '2026-11-02T09:00:00.000Z',
}

export const tondeuse: Item = {
  id: 'i-tondeuse',
  ownerId: 'u-bruno',
  title: 'Tondeuse électrique',
  description: 'Coupe 38 cm.',
  category: 'garden',
  createdAt: '2026-11-05T14:30:00.000Z',
}

export interface FakeApiOptions {
  items?: Item[]
  users?: User[]
  loans?: Loan[]
  reviews?: Review[]
  /** Utilisateur courant (X-User-Id). Par défaut : Alice. */
  userId?: string
  /** « Aujourd'hui » en UTC, YYYY-MM-DD. Par défaut : la vraie date du jour. */
  today?: string
}

export type FakeApi = ApiClient & {
  /** État en mémoire, pour vérifier l'effet des actions. */
  readonly state: { loans: Loan[]; reviews: Review[] }
}

/** Prêt de test : la tondeuse de Bruno empruntée par Alice, à l'état `requested`. */
export function makeLoan(overrides: Partial<Loan> = {}): Loan {
  const today = todayUtc()
  return {
    id: 'l-1',
    itemId: tondeuse.id,
    lenderId: bruno.id,
    borrowerId: alice.id,
    startDate: today,
    endDate: addDays(today, 3),
    message: null,
    refusalReason: null,
    status: 'requested',
    overdue: false,
    extension: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    handedOverAt: null,
    returnedAt: null,
    ...overrides,
  }
}

const fail = (status: number, code: string, message: string): never => {
  throw new ApiError(status, code, message)
}

const overlaps = (a: { startDate: string; endDate: string }, b: { startDate: string; endDate: string }) =>
  a.startDate <= b.endDate && b.startDate <= a.endDate

const blocking: readonly LoanStatus[] = ['accepted', 'handed_over']

/** Faux client en mémoire pour les tests de pages : applique les règles de base du contrat 0.2.0. */
export function fakeApi(options: FakeApiOptions = {}): FakeApi {
  const items = options.items ?? [tondeuse, perceuse]
  const users = options.users ?? [alice, bruno, chloe]
  const userId = options.userId ?? alice.id
  const today = options.today ?? todayUtc()
  const state = {
    loans: (options.loans ?? []).map((loan) => ({ ...loan })),
    reviews: [...(options.reviews ?? [])],
  }
  let nextId = state.loans.length + 1
  const now = () => new Date().toISOString()

  const findUser = (id: string) => users.find((user) => user.id === id) ?? fail(404, 'NOT_FOUND', 'Utilisateur introuvable.')
  const findItem = (id: string) => items.find((item) => item.id === id) ?? fail(404, 'NOT_FOUND', 'Objet introuvable.')
  const withOverdue = (loan: Loan): Loan => ({
    ...loan,
    overdue: loan.status === 'handed_over' && loan.endDate < today,
  })

  function isVisible(review: Review): boolean {
    const loan = state.loans.find((candidate) => candidate.id === review.loanId)
    const both = state.reviews.filter((other) => other.loanId === review.loanId).length === 2
    const late = loan?.returnedAt != null && daysBetween(loan.returnedAt.slice(0, 10), today) >= 14
    return both || late
  }

  function ratingOf(targetId: string): Rating {
    const visible = state.reviews.filter((review) => review.targetId === targetId && isVisible(review))
    if (visible.length === 0) return { average: null, count: 0 }
    const sum = visible.reduce((total, review) => total + review.rating, 0)
    return { average: Math.round((sum / visible.length) * 10) / 10, count: visible.length }
  }

  /** Prêt dont l'utilisateur courant est participant ; 403 sinon (décision #17). */
  function participantLoan(id: string): Loan {
    const loan = state.loans.find((candidate) => candidate.id === id) ?? fail(404, 'NOT_FOUND', 'Prêt introuvable.')
    if (loan.lenderId !== userId && loan.borrowerId !== userId)
      fail(403, 'FORBIDDEN', "Vous n'êtes pas participant de ce prêt.")
    return loan
  }

  function act(id: string, role: 'lender' | 'borrower', allowed: readonly LoanStatus[], apply: (loan: Loan) => void) {
    const loan = participantLoan(id)
    const actor = role === 'lender' ? loan.lenderId : loan.borrowerId
    if (actor !== userId) fail(403, 'FORBIDDEN', 'Action réservée à l’autre participant.')
    if (!allowed.includes(loan.status)) fail(409, 'INVALID_STATE', 'Action impossible dans cet état.')
    apply(loan)
    return Promise.resolve({ loan: withOverdue(loan) })
  }

  const run = <T>(body: () => T | Promise<T>): Promise<T> => {
    try {
      return Promise.resolve(body())
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)))
    }
  }

  const client: ApiClient = {
    me: () => run(() => ({ user: findUser(userId) })),
    getUser: (id) =>
      run(() => ({
        user: findUser(id),
        rating: ratingOf(id),
        reviews: state.reviews.filter((review) => review.targetId === id && isVisible(review)),
      })),
    listItems: (category) =>
      Promise.resolve({
        items: items.filter((item) => category === undefined || item.category === category),
      }),
    getItem: (id) =>
      run(() => {
        const item = findItem(id)
        return { item, owner: findUser(item.ownerId), ownerRating: ratingOf(item.ownerId) }
      }),

    requestLoan: (itemId, input) =>
      run(() => {
        const item = findItem(itemId)
        if (item.ownerId === userId) fail(403, 'FORBIDDEN', 'Vous ne pouvez pas emprunter votre propre objet.')
        const { startDate, endDate } = input
        if (startDate < today || endDate < startDate || daysBetween(startDate, endDate) > MAX_LOAN_DAYS)
          fail(400, 'INVALID_REQUEST', 'Dates invalides.')
        if (state.loans.some((loan) => loan.itemId === itemId && blocking.includes(loan.status) && overlaps(loan, input)))
          fail(409, 'CONFLICT', "L'objet est déjà prêté sur ces dates.")
        const loan: Loan = {
          id: `l-${nextId++}`,
          itemId,
          lenderId: item.ownerId,
          borrowerId: userId,
          startDate,
          endDate,
          message: input.message ?? null,
          refusalReason: null,
          status: 'requested',
          overdue: false,
          extension: null,
          createdAt: now(),
          handedOverAt: null,
          returnedAt: null,
        }
        state.loans.push(loan)
        return { loan }
      }),
    listLoans: (role) =>
      Promise.resolve({
        loans: state.loans
          .filter((loan) => (role === 'lender' ? loan.lenderId : loan.borrowerId) === userId)
          .map(withOverdue)
          .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.createdAt.localeCompare(a.createdAt)),
      }),
    getLoan: (id) =>
      run(() => {
        const loan = state.loans.find((candidate) => candidate.id === id)
        if (loan === undefined || (loan.lenderId !== userId && loan.borrowerId !== userId))
          fail(404, 'NOT_FOUND', 'Prêt introuvable.')
        const found = loan as Loan
        return {
          loan: withOverdue(found),
          item: findItem(found.itemId),
          lender: findUser(found.lenderId),
          borrower: findUser(found.borrowerId),
        }
      }),
    acceptLoan: (id) =>
      run(() =>
        act(id, 'lender', ['requested'], (loan) => {
          loan.status = 'accepted'
          for (const other of state.loans)
            if (other.id !== loan.id && other.itemId === loan.itemId && other.status === 'requested' && overlaps(other, loan)) {
              other.status = 'refused'
              other.refusalReason = 'Objet déjà prêté sur ces dates'
            }
        }),
      ),
    refuseLoan: (id, reason) =>
      run(() =>
        act(id, 'lender', ['requested'], (loan) => {
          loan.status = 'refused'
          loan.refusalReason = reason ?? null
        }),
      ),
    cancelLoan: (id) =>
      run(() =>
        act(id, 'borrower', ['requested', 'accepted'], (loan) => {
          loan.status = 'cancelled'
        }),
      ),
    handOverLoan: (id) =>
      run(() =>
        act(id, 'lender', ['accepted'], (loan) => {
          if (today < loan.startDate) fail(409, 'INVALID_STATE', 'Remise possible à partir de la date de début.')
          loan.status = 'handed_over'
          loan.handedOverAt = now()
        }),
      ),
    returnLoan: (id) =>
      run(() =>
        act(id, 'lender', ['handed_over'], (loan) => {
          loan.status = 'returned'
          loan.returnedAt = now()
        }),
      ),
    requestExtension: (id) =>
      run(() =>
        act(id, 'borrower', ['handed_over'], (loan) => {
          if (loan.extension !== null || today > loan.endDate)
            fail(409, 'INVALID_STATE', 'Prolongation impossible.')
          const newEndDate = addDays(loan.endDate, EXTENSION_DAYS)
          const period = { startDate: addDays(loan.endDate, 1), endDate: newEndDate }
          if (state.loans.some((other) => other.id !== loan.id && other.itemId === loan.itemId && blocking.includes(other.status) && overlaps(other, period)))
            fail(409, 'CONFLICT', "L'objet est déjà prêté sur ces dates.")
          loan.extension = { status: 'requested', newEndDate, requestedAt: now() }
        }),
      ),
    acceptExtension: (id) =>
      run(() =>
        act(id, 'lender', ['handed_over'], (loan) => {
          if (loan.extension?.status !== 'requested') fail(409, 'INVALID_STATE', 'Aucune prolongation en attente.')
          const extension = loan.extension as NonNullable<Loan['extension']>
          loan.extension = { ...extension, status: 'accepted' }
          loan.endDate = extension.newEndDate
        }),
      ),
    refuseExtension: (id) =>
      run(() =>
        act(id, 'lender', ['handed_over'], (loan) => {
          if (loan.extension?.status !== 'requested') fail(409, 'INVALID_STATE', 'Aucune prolongation en attente.')
          const extension = loan.extension as NonNullable<Loan['extension']>
          loan.extension = { ...extension, status: 'refused' }
        }),
      ),

    listLoanReviews: (id) =>
      run(() => {
        const loan = participantLoan(id)
        const ofLoan = state.reviews.filter((review) => review.loanId === loan.id)
        return {
          reviews: ofLoan.filter(isVisible),
          mine: ofLoan.find((review) => review.authorId === userId) ?? null,
        }
      }),
    createReview: (id, input) =>
      run(() => {
        const loan = participantLoan(id)
        if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
          fail(400, 'INVALID_REQUEST', 'La note va de 1 à 5.')
        if ((input.comment?.length ?? 0) > 500) fail(400, 'INVALID_REQUEST', 'Commentaire trop long.')
        if (loan.status !== 'returned' || loan.returnedAt === null) fail(409, 'INVALID_STATE', 'Prêt non terminé.')
        if (daysBetween((loan.returnedAt ?? '').slice(0, 10), today) > 14) fail(409, 'INVALID_STATE', 'Délai dépassé.')
        if (state.reviews.some((review) => review.loanId === id && review.authorId === userId))
          fail(409, 'INVALID_STATE', 'Avis déjà donné.')
        const review: Review = {
          id: `r-${state.reviews.length + 1}`,
          loanId: id,
          authorId: userId,
          targetId: loan.lenderId === userId ? loan.borrowerId : loan.lenderId,
          rating: input.rating,
          comment: input.comment ?? null,
          createdAt: now(),
        }
        state.reviews.push(review)
        return { review }
      }),
  }

  return Object.assign(client, { state })
}
