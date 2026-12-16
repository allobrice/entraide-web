import { render, screen } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ApiProvider } from '../src/api/ApiContext.tsx'
import { AppRoutes } from '../src/App.tsx'
import { fakeApi } from './fakeApi.ts'

function renderAt(path: string) {
  return render(
    <ApiProvider client={fakeApi()}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </ApiProvider>,
  )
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
    expect(screen.getByText(/Prêté par Alice/)).toBeInTheDocument()
  })

  it('signale un objet introuvable', async () => {
    renderAt('/items/i-inconnu')
    expect(await screen.findByRole('alert')).toHaveTextContent('Objet introuvable.')
  })
})
