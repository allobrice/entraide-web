import { BrowserRouter, Route, Routes } from 'react-router'
import { ApiProvider } from './api/ApiContext.tsx'
import type { ApiClient } from './api/client.ts'
import { CatalogPage } from './pages/CatalogPage.tsx'
import { ItemPage } from './pages/ItemPage.tsx'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<CatalogPage />} />
      <Route path="/items/:id" element={<ItemPage />} />
    </Routes>
  )
}

export function App({ client }: { client: ApiClient }) {
  return (
    <ApiProvider client={client}>
      <BrowserRouter>
        <header>
          <strong>Entraide</strong> · le prêt entre voisins
        </header>
        <main>
          <AppRoutes />
        </main>
      </BrowserRouter>
    </ApiProvider>
  )
}
