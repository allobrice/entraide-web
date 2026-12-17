import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Loan, Review } from '../src/api/types.ts'
import { addDays, todayUtc } from '../src/components/dates.ts'
import { alice, bruno, chloe, fakeApi, makeLoan } from './fakeApi.ts'
import { renderApp } from './renderApp.tsx'

const today = todayUtc()
const daysAgo = (days: number) => `${addDays(today, -days)}T10:00:00.000Z`

function returnedLoan(overrides: Partial<Loan> = {}): Loan {
  return makeLoan({
    status: 'returned',
    startDate: addDays(today, -6),
    endDate: addDays(today, -3),
    handedOverAt: daysAgo(6),
    returnedAt: daysAgo(2),
    ...overrides,
  })
}

function review(overrides: Partial<Review> & Pick<Review, 'id' | 'authorId' | 'targetId' | 'rating'>): Review {
  return { loanId: 'l-1', comment: null, createdAt: daysAgo(1), ...overrides }
}

async function openLoan(loans: Loan[], userId: string, reviews: Review[] = []) {
  const api = fakeApi({ userId, loans, reviews })
  renderApp(api, '/loans/l-1')
  await screen.findByRole('heading', { name: /Prêt : Tondeuse électrique/ })
  return api
}

const reviewForm = () => screen.queryByRole('form', { name: 'Donner un avis' })

describe('parcours 5 : retard visible sur le prêt', () => {
  it('affiche « En retard » quand l’API marque le prêt en retard', async () => {
    await openLoan([makeLoan({ status: 'handed_over', startDate: addDays(today, -5), endDate: addDays(today, -1) })], alice.id)
    expect(screen.getByText('En retard')).toBeInTheDocument()
  })

  it('ne l’affiche pas sinon', async () => {
    await openLoan([makeLoan({ status: 'handed_over' })], bruno.id)
    expect(screen.queryByText('En retard')).not.toBeInTheDocument()
  })
})

describe('parcours 6 : avis après le retour', () => {
  it("n'affiche pas d'avis tant que l'objet n'est pas rendu", async () => {
    await openLoan([makeLoan({ status: 'handed_over' })], alice.id)
    expect(screen.queryByRole('region', { name: 'Avis' })).not.toBeInTheDocument()
  })

  it("propose l'avis sur un prêt rendu, et masque celui de l'autre tant qu'il n'est pas visible", async () => {
    const api = await openLoan([returnedLoan()], alice.id)
    expect(await screen.findByRole('form', { name: 'Donner un avis' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Commentaire (facultatif)'), { target: { value: 'Très arrangeant' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }))

    expect(await screen.findByText(/Votre avis :/)).toHaveTextContent('Votre avis : 4/5 · « Très arrangeant »')
    expect(reviewForm()).not.toBeInTheDocument()
    expect(screen.getByText(/L'avis de Bruno sera visible quand vous aurez tous les deux donné le vôtre/)).toBeInTheDocument()
    expect(api.state.reviews).toEqual([
      expect.objectContaining({ authorId: alice.id, targetId: bruno.id, rating: 4, comment: 'Très arrangeant' }),
    ])
  })

  it("montre l'avis de l'autre quand les deux ont donné le leur", async () => {
    const theirs = review({ id: 'r-1', authorId: bruno.id, targetId: alice.id, rating: 5, comment: 'Ponctuelle' })
    await openLoan([returnedLoan()], alice.id, [theirs])
    expect(screen.queryByText(/Avis de Bruno/)).not.toBeInTheDocument()

    fireEvent.change(await screen.findByLabelText('Note'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }))

    expect(await screen.findByText(/Avis de Bruno/)).toHaveTextContent('Avis de Bruno : 5/5 · « Ponctuelle »')
    expect(screen.getByText(/Votre avis :/)).toHaveTextContent('Votre avis : 3/5')
  })

  it("n'affiche plus le formulaire quand l'avis est déjà donné", async () => {
    const mine = review({ id: 'r-1', authorId: alice.id, targetId: bruno.id, rating: 5 })
    await openLoan([returnedLoan()], alice.id, [mine])
    expect(await screen.findByText(/Votre avis :/)).toHaveTextContent('Votre avis : 5/5')
    expect(reviewForm()).not.toBeInTheDocument()
  })

  it('ferme les avis au-delà de 14 jours, et montre alors celui de l’autre', async () => {
    const theirs = review({ id: 'r-1', authorId: bruno.id, targetId: alice.id, rating: 4 })
    await openLoan([returnedLoan({ returnedAt: daysAgo(20) })], alice.id, [theirs])
    expect(await screen.findByText(/Le délai de 14 jours pour donner un avis est dépassé/)).toBeInTheDocument()
    expect(reviewForm()).not.toBeInTheDocument()
    expect(screen.getByText(/Avis de Bruno/)).toHaveTextContent('Avis de Bruno : 4/5')
  })

  it('demande une note avant de publier', async () => {
    const api = await openLoan([returnedLoan()], bruno.id)
    fireEvent.click(await screen.findByRole('button', { name: 'Publier mon avis' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choisissez une note de 1 à 5.')
    expect(api.state.reviews).toHaveLength(0)
  })

  it("affiche l'erreur de l'API", async () => {
    const api = await openLoan([returnedLoan()], bruno.id)
    await screen.findByRole('form', { name: 'Donner un avis' })
    api.state.reviews.push(review({ id: 'r-x', authorId: bruno.id, targetId: alice.id, rating: 2 }))
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Avis déjà donné.')
  })
})

describe('note moyenne : profil et fiche objet', () => {
  // Bruno : 5 (avis croisés, visibles) et 4 (de Chloé, visible après 14 jours) → 4,5/5 sur 2 avis.
  const loans = [
    returnedLoan(),
    returnedLoan({ id: 'l-2', borrowerId: chloe.id, returnedAt: daysAgo(20) }),
  ]
  const reviews = [
    review({ id: 'r-1', authorId: alice.id, targetId: bruno.id, rating: 5, comment: 'Super prêteur' }),
    review({ id: 'r-2', authorId: bruno.id, targetId: alice.id, rating: 4 }),
    review({ id: 'r-3', loanId: 'l-2', authorId: chloe.id, targetId: bruno.id, rating: 4 }),
  ]

  it('affiche la moyenne, le nombre et les avis reçus sur le profil', async () => {
    renderApp(fakeApi({ loans, reviews }), '/users/u-bruno')
    expect(await screen.findByRole('heading', { name: 'Bruno' })).toBeInTheDocument()
    expect(screen.getByText(/Note moyenne/)).toHaveTextContent('Note moyenne : 4,5/5 (2 avis)')
    const list = within(screen.getByRole('list', { name: 'Avis reçus' })).getAllByRole('listitem')
    expect(list).toHaveLength(2)
    expect(screen.getByText(/Super prêteur/)).toBeInTheDocument()
  })

  it("affiche « Pas encore d'avis » sans avis visible", async () => {
    renderApp(fakeApi(), '/users/u-chloe')
    expect(await screen.findByText(/Note moyenne/)).toHaveTextContent("Note moyenne : Pas encore d'avis")
    expect(screen.getByText('Aucun avis visible pour le moment.')).toBeInTheDocument()
  })

  it('affiche la note du prêteur sur la fiche objet, avec un lien vers son profil', async () => {
    renderApp(fakeApi({ loans, reviews }), '/items/i-tondeuse')
    expect(await screen.findByText(/Note du prêteur/)).toHaveTextContent('Note du prêteur : 4,5/5 (2 avis)')
    expect(screen.getByRole('link', { name: 'Bruno' })).toHaveAttribute('href', '/users/u-bruno')
  })
})
