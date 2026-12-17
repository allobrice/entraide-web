import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Item } from '../src/api/types.ts'
import { addDays, todayUtc } from '../src/components/dates.ts'
import { alice, bruno, fakeApi, makeLoan, perceuse, tondeuse } from './fakeApi.ts'
import { renderApp } from './renderApp.tsx'

const today = todayUtc()

const velo: Item = { ...tondeuse, id: 'i-velo', title: 'Vélo cargo', category: 'leisure' }
const raclette: Item = { ...tondeuse, id: 'i-raclette', title: 'Appareil à raclette', category: 'kitchen' }
const items = [tondeuse, perceuse, velo, raclette]

const borrowed = [
  makeLoan({ id: 'l-recent', itemId: velo.id, status: 'requested', createdAt: '2026-12-10T10:00:00.000Z' }),
  makeLoan({
    id: 'l-retard',
    itemId: tondeuse.id,
    status: 'handed_over',
    startDate: addDays(today, -6),
    endDate: addDays(today, -2),
    createdAt: '2026-12-01T10:00:00.000Z',
  }),
  makeLoan({
    id: 'l-rendu',
    itemId: raclette.id,
    status: 'returned',
    createdAt: '2026-12-12T10:00:00.000Z',
    returnedAt: '2026-12-13T10:00:00.000Z',
  }),
]

function rows(name: string): HTMLElement[] {
  return within(screen.getByRole('list', { name })).getAllByRole('listitem')
}

describe('parcours 4 : mes prêts et mes emprunts', () => {
  it("s'ouvrent depuis la navigation", async () => {
    renderApp(fakeApi({ items, loans: borrowed }), '/')
    fireEvent.click(screen.getByRole('link', { name: 'Mes emprunts' }))
    expect(await screen.findByRole('heading', { name: 'Mes emprunts' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Mes prêts' }))
    expect(await screen.findByRole('heading', { name: 'Mes prêts' })).toBeInTheDocument()
  })

  it('liste mes emprunts, retards en tête et marqués, avec un lien vers chaque prêt', async () => {
    renderApp(fakeApi({ userId: alice.id, items, loans: borrowed }), '/mes-emprunts')
    await screen.findByRole('list', { name: 'Mes emprunts' })
    const list = rows('Mes emprunts')
    expect(list.map((row) => within(row).getByRole('link').textContent)).toEqual([
      'Tondeuse électrique',
      'Appareil à raclette',
      'Vélo cargo',
    ])
    expect(list[0]).toHaveTextContent('En retard')
    expect(list[0]).toHaveTextContent('Emprunté à Bruno')
    expect(list[0]).toHaveTextContent('Objet remis')
    expect(list[1]).not.toHaveTextContent('En retard')
    expect(list[2]).toHaveTextContent('Demande en attente')
    expect(within(list[0] as HTMLElement).getByRole('link')).toHaveAttribute('href', '/loans/l-retard')
  })

  it("garde l'ordre renvoyé par l'API sans le retrier", async () => {
    const api = fakeApi({ userId: alice.id, items, loans: borrowed })
    const apiOrder = ['l-recent', 'l-retard', 'l-rendu']
    const client = {
      ...api,
      listLoans: () =>
        Promise.resolve({ loans: apiOrder.map((id) => borrowed.find((loan) => loan.id === id)).filter((loan) => loan !== undefined) }),
    }
    renderApp(client, '/mes-emprunts')
    await screen.findByRole('list', { name: 'Mes emprunts' })
    expect(rows('Mes emprunts').map((row) => within(row).getByRole('link').getAttribute('href'))).toEqual(
      apiOrder.map((id) => `/loans/${id}`),
    )
  })

  it("marque le retard chez le prêteur aussi", async () => {
    renderApp(fakeApi({ userId: bruno.id, items, loans: borrowed }), '/mes-prets')
    await screen.findByRole('list', { name: 'Mes prêts' })
    const list = rows('Mes prêts')
    expect(list[0]).toHaveTextContent('Tondeuse électrique')
    expect(list[0]).toHaveTextContent('Prêté à Alice')
    expect(list[0]).toHaveTextContent('En retard')
  })

  it('affiche un texte quand la liste est vide', async () => {
    renderApp(fakeApi({ userId: alice.id, items, loans: borrowed }), '/mes-prets')
    expect(await screen.findByText('Vous ne prêtez aucun objet pour le moment.')).toBeInTheDocument()
  })
})
