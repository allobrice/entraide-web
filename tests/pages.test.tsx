import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi } from './fakeApi.ts'
import { renderApp } from './renderApp.tsx'

function renderAt(path: string) {
  return renderApp(fakeApi(), path)
}

describe('pages du socle', () => {
  it('liste les objets du catalogue et filtre par catégorie', async () => {
    renderAt('/')
    expect(await screen.findByRole('link', { name: 'Tondeuse électrique' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Perceuse-visseuse' })).toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox', { name: /Catégorie/ }), {
      target: { value: 'garden' },
    })
    expect(await screen.findByRole('link', { name: 'Tondeuse électrique' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Perceuse-visseuse' })).not.toBeInTheDocument()
  })

  it("affiche la fiche d'un objet et son propriétaire", async () => {
    renderAt('/items/i-perceuse')
    expect(await screen.findByRole('heading', { name: 'Perceuse-visseuse' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Alice' })).toHaveAttribute('href', '/users/u-alice')
  })

  it('signale un objet introuvable', async () => {
    renderAt('/items/i-inconnu')
    expect(await screen.findByRole('alert')).toHaveTextContent('Objet introuvable.')
  })
})
