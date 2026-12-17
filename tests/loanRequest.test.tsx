import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addDays, todayUtc } from '../src/components/dates.ts'
import { alice, bruno, fakeApi, makeLoan, tondeuse } from './fakeApi.ts'
import { renderApp } from './renderApp.tsx'

const today = todayUtc()

function fillDates(start: string, end: string) {
  fireEvent.change(screen.getByLabelText('Date de début'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('Date de retour'), { target: { value: end } })
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }))

describe('parcours 1 : demander un objet', () => {
  it("n'affiche pas le formulaire sur son propre objet", async () => {
    renderApp(fakeApi({ userId: alice.id }), '/items/i-perceuse')
    expect(await screen.findByText(/C'est votre objet/)).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Demander ce prêt' })).not.toBeInTheDocument()
  })

  it("envoie la demande et ouvre la page du prêt", async () => {
    const api = fakeApi({ userId: alice.id })
    renderApp(api, '/items/i-tondeuse')
    await screen.findByRole('form', { name: 'Demander ce prêt' })
    fillDates(addDays(today, 1), addDays(today, 5))
    fireEvent.change(screen.getByLabelText('Message (facultatif)'), { target: { value: 'Pour samedi' } })
    submit()

    expect(await screen.findByText('Demande en attente')).toBeInTheDocument()
    expect(screen.getByText('Message : « Pour samedi »')).toBeInTheDocument()
    expect(api.state.loans).toHaveLength(1)
    expect(api.state.loans[0]).toMatchObject({
      itemId: tondeuse.id,
      borrowerId: alice.id,
      lenderId: bruno.id,
      startDate: addDays(today, 1),
      endDate: addDays(today, 5),
      message: 'Pour samedi',
      status: 'requested',
    })
  })

  it.each([
    ['une date de début passée', addDays(today, -1), addDays(today, 2), 'La date de début ne peut pas être passée.'],
    ['un retour avant le début', addDays(today, 3), addDays(today, 1), 'La date de retour doit suivre la date de début.'],
    ['plus de 14 jours', today, addDays(today, 15), 'Un prêt dure 14 jours au plus.'],
    ['des dates manquantes', '', '', 'Indiquez les dates de début et de retour.'],
  ])('refuse côté client %s', async (_case, start, end, message) => {
    const api = fakeApi({ userId: alice.id })
    renderApp(api, '/items/i-tondeuse')
    await screen.findByRole('form', { name: 'Demander ce prêt' })
    fillDates(start, end)
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(api.state.loans).toHaveLength(0)
  })

  it('accepte une durée de 14 jours exactement', async () => {
    const api = fakeApi({ userId: alice.id })
    renderApp(api, '/items/i-tondeuse')
    await screen.findByRole('form', { name: 'Demander ce prêt' })
    fillDates(today, addDays(today, 14))
    submit()
    expect(await screen.findByText('Demande en attente')).toBeInTheDocument()
  })

  it("affiche l'erreur 409 de l'API quand les dates sont déjà prises", async () => {
    const taken = makeLoan({
      id: 'l-pris',
      borrowerId: 'u-chloe',
      status: 'accepted',
      startDate: addDays(today, 2),
      endDate: addDays(today, 4),
    })
    const api = fakeApi({ userId: alice.id, loans: [taken] })
    renderApp(api, '/items/i-tondeuse')
    await screen.findByRole('form', { name: 'Demander ce prêt' })
    fillDates(addDays(today, 3), addDays(today, 6))
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('Ces dates sont déjà prises pour cet objet')
    expect(api.state.loans).toHaveLength(1)
  })
})
