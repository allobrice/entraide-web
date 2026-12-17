import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Loan } from '../src/api/types.ts'
import { addDays, todayUtc } from '../src/components/dates.ts'
import { alice, bruno, fakeApi, makeLoan } from './fakeApi.ts'
import { renderApp } from './renderApp.tsx'

const today = todayUtc()

const allActions = [
  'Accepter la demande',
  'Refuser la demande',
  'Annuler la demande',
  "J'ai remis l'objet",
  "J'ai récupéré l'objet",
  'Demander une prolongation de 7 jours',
  'Accepter la prolongation',
  'Refuser la prolongation',
] as const

async function openLoan(loan: Loan, userId: string, extra: Loan[] = []) {
  const api = fakeApi({ userId, loans: [loan, ...extra] })
  renderApp(api, `/loans/${loan.id}`)
  await screen.findByRole('heading', { name: /Prêt : Tondeuse électrique/ })
  return api
}

function visibleActions(): string[] {
  return allActions.filter((name) => screen.queryByRole('button', { name }) !== null)
}

async function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

describe('page du prêt : actions selon le rôle et le statut', () => {
  it.each<[string, Partial<Loan>, 'lender' | 'borrower', string[]]>([
    ['demande, prêteur', { status: 'requested' }, 'lender', ['Accepter la demande', 'Refuser la demande']],
    ['demande, emprunteur', { status: 'requested' }, 'borrower', ['Annuler la demande']],
    ['acceptée, prêteur, jour de début', { status: 'accepted' }, 'lender', ["J'ai remis l'objet"]],
    ['acceptée, prêteur, avant le début', { status: 'accepted', startDate: addDays(today, 2), endDate: addDays(today, 4) }, 'lender', []],
    ['acceptée, emprunteur', { status: 'accepted' }, 'borrower', ['Annuler la demande']],
    ['remis, prêteur', { status: 'handed_over' }, 'lender', ["J'ai récupéré l'objet"]],
    ['remis, emprunteur', { status: 'handed_over' }, 'borrower', ['Demander une prolongation de 7 jours']],
    ['remis, emprunteur, après la date de retour', { status: 'handed_over', startDate: addDays(today, -5), endDate: addDays(today, -1) }, 'borrower', []],
    ['remis, prolongation déjà refusée, emprunteur', { status: 'handed_over', extension: { status: 'refused', newEndDate: addDays(today, 10), requestedAt: '2026-12-01T10:00:00.000Z' } }, 'borrower', []],
    ['remis, prolongation demandée, prêteur', { status: 'handed_over', extension: { status: 'requested', newEndDate: addDays(today, 10), requestedAt: '2026-12-01T10:00:00.000Z' } }, 'lender', ["J'ai récupéré l'objet", 'Accepter la prolongation', 'Refuser la prolongation']],
    ['remis, prolongation demandée, emprunteur', { status: 'handed_over', extension: { status: 'requested', newEndDate: addDays(today, 10), requestedAt: '2026-12-01T10:00:00.000Z' } }, 'borrower', []],
    ['refusée, prêteur', { status: 'refused' }, 'lender', []],
    ['refusée, emprunteur', { status: 'refused' }, 'borrower', []],
    ['annulée, emprunteur', { status: 'cancelled' }, 'borrower', []],
    ['rendu, prêteur', { status: 'returned' }, 'lender', []],
    ['rendu, emprunteur', { status: 'returned' }, 'borrower', []],
  ])('%s', async (_case, overrides, role, expected) => {
    await openLoan(makeLoan(overrides), role === 'lender' ? bruno.id : alice.id)
    expect(visibleActions()).toEqual(expected)
  })

  it('annonce la date à partir de laquelle la remise est possible', async () => {
    await openLoan(makeLoan({ status: 'accepted', startDate: addDays(today, 2), endDate: addDays(today, 4) }), bruno.id)
    expect(screen.getByText(/Vous pourrez indiquer la remise à partir du/)).toBeInTheDocument()
  })
})

describe('parcours 2 : répondre à une demande', () => {
  it('le prêteur accepte, et les demandes qui chevauchent sont refusées', async () => {
    const other = makeLoan({ id: 'l-2', borrowerId: 'u-chloe' })
    const api = await openLoan(makeLoan(), bruno.id, [other])
    await click('Accepter la demande')
    expect(await screen.findByText('Demande acceptée')).toBeInTheDocument()
    expect(api.state.loans.find((loan) => loan.id === 'l-2')).toMatchObject({
      status: 'refused',
      refusalReason: 'Objet déjà prêté sur ces dates',
    })
  })

  it('le prêteur refuse avec un motif', async () => {
    const api = await openLoan(makeLoan(), bruno.id)
    await click('Refuser la demande')
    const form = screen.getByRole('form', { name: 'Refuser la demande' })
    fireEvent.change(within(form).getByLabelText('Motif du refus (facultatif)'), {
      target: { value: 'Je pars ce week-end' },
    })
    fireEvent.click(within(form).getByRole('button', { name: 'Confirmer le refus' }))
    expect(await screen.findByText('Demande refusée')).toBeInTheDocument()
    expect(screen.getByText('Motif du refus : Je pars ce week-end')).toBeInTheDocument()
    expect(api.state.loans[0]?.refusalReason).toBe('Je pars ce week-end')
  })

  it('le prêteur refuse sans motif', async () => {
    const api = await openLoan(makeLoan(), bruno.id)
    await click('Refuser la demande')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(await screen.findByText('Demande refusée')).toBeInTheDocument()
    expect(api.state.loans[0]?.refusalReason).toBeNull()
  })

  it("l'emprunteur annule sa demande acceptée", async () => {
    const api = await openLoan(makeLoan({ status: 'accepted' }), alice.id)
    await click('Annuler la demande')
    expect(await screen.findByText('Annulé')).toBeInTheDocument()
    expect(api.state.loans[0]?.status).toBe('cancelled')
  })
})

describe('parcours 3 : remise, prolongation et retour', () => {
  it('le prêteur indique la remise puis le retour', async () => {
    const api = await openLoan(makeLoan({ status: 'accepted' }), bruno.id)
    await click("J'ai remis l'objet")
    expect(await screen.findByText('Objet remis')).toBeInTheDocument()
    expect(api.state.loans[0]?.handedOverAt).not.toBeNull()

    await click("J'ai récupéré l'objet")
    expect(await screen.findByText('Objet rendu')).toBeInTheDocument()
    expect(api.state.loans[0]?.returnedAt).not.toBeNull()
  })

  it("l'emprunteur demande une prolongation de 7 jours", async () => {
    const loan = makeLoan({ status: 'handed_over' })
    const api = await openLoan(loan, alice.id)
    await click('Demander une prolongation de 7 jours')
    expect(await screen.findByText(/Prolongation demandée jusqu'au/)).toBeInTheDocument()
    expect(screen.getByText(/En attente de la réponse du prêteur/)).toBeInTheDocument()
    expect(api.state.loans[0]?.extension).toMatchObject({
      status: 'requested',
      newEndDate: addDays(loan.endDate, 7),
    })
  })

  it('le prêteur accepte la prolongation : la date de retour est repoussée', async () => {
    const loan = makeLoan({
      status: 'handed_over',
      extension: { status: 'requested', newEndDate: addDays(today, 10), requestedAt: '2026-12-01T10:00:00.000Z' },
    })
    const api = await openLoan(loan, bruno.id)
    await click('Accepter la prolongation')
    expect(await screen.findByText(/Prolongation acceptée jusqu'au/)).toBeInTheDocument()
    expect(api.state.loans[0]?.endDate).toBe(addDays(today, 10))
  })

  it('le prêteur refuse la prolongation : la date de retour ne change pas', async () => {
    const loan = makeLoan({
      status: 'handed_over',
      extension: { status: 'requested', newEndDate: addDays(today, 10), requestedAt: '2026-12-01T10:00:00.000Z' },
    })
    const api = await openLoan(loan, bruno.id)
    await click('Refuser la prolongation')
    expect(await screen.findByText(/Prolongation refusée jusqu'au/)).toBeInTheDocument()
    expect(api.state.loans[0]?.endDate).toBe(loan.endDate)
  })

  it("affiche l'erreur 409 de l'API quand la prolongation chevauche un autre prêt", async () => {
    const loan = makeLoan({ status: 'handed_over' })
    const next = makeLoan({
      id: 'l-2',
      borrowerId: 'u-chloe',
      status: 'accepted',
      startDate: addDays(loan.endDate, 2),
      endDate: addDays(loan.endDate, 4),
    })
    const api = await openLoan(loan, alice.id, [next])
    await click('Demander une prolongation de 7 jours')
    expect(await screen.findByRole('alert')).toHaveTextContent('Ces dates chevauchent un autre prêt de cet objet.')
    expect(api.state.loans[0]?.extension).toBeNull()
  })
})

describe('page du prêt : erreurs', () => {
  it("affiche l'erreur d'un prêt inconnu ou dont on n'est pas participant", async () => {
    renderApp(fakeApi({ userId: 'u-chloe', loans: [makeLoan()] }), '/loans/l-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Prêt introuvable.')
  })

  it("affiche l'erreur d'état renvoyée par l'API", async () => {
    const api = await openLoan(makeLoan(), bruno.id)
    const loan = api.state.loans[0]
    if (loan !== undefined) loan.status = 'cancelled'
    await click('Accepter la demande')
    expect(await screen.findByRole('alert')).toHaveTextContent('Action impossible dans cet état.')
  })
})
