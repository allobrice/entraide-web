import type { ApiClient } from '../src/api/client.ts'
import type { Item, User } from '../src/api/types.ts'

export const alice: User = { id: 'u-alice', displayName: 'Alice', neighborhood: 'Croix-Rousse' }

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

/** Faux client en mémoire pour les tests de pages. */
export function fakeApi(items: Item[] = [tondeuse, perceuse]): ApiClient {
  return {
    me: () => Promise.resolve({ user: alice }),
    listItems: (category) =>
      Promise.resolve({
        items: items.filter((item) => category === undefined || item.category === category),
      }),
    getItem: (id) => {
      const item = items.find((candidate) => candidate.id === id)
      return item === undefined
        ? Promise.reject(new Error('Objet introuvable.'))
        : Promise.resolve({ item, owner: alice })
    },
  }
}
