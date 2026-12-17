import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ApiProvider } from '../src/api/ApiContext.tsx'
import type { ApiClient } from '../src/api/client.ts'
import { AppNav, AppRoutes } from '../src/App.tsx'

export function renderApp(client: ApiClient, path: string) {
  return render(
    <ApiProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppNav />
        <AppRoutes />
      </MemoryRouter>
    </ApiProvider>,
  )
}
