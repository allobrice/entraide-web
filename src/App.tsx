import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { ApiProvider } from './api/ApiContext.tsx'
import type { ApiClient } from './api/client.ts'
import { CatalogPage } from './pages/CatalogPage.tsx'
import { ItemPage } from './pages/ItemPage.tsx'
import { LoanPage } from './pages/LoanPage.tsx'
import { MyLoansPage } from './pages/MyLoansPage.tsx'
import { UserPage } from './pages/UserPage.tsx'

export function AppNav() {
  return (
    <nav aria-label="Navigation principale">
      <NavLink to="/" end>
        Catalogue
      </NavLink>{' '}
      · <NavLink to="/mes-prets">Mes prêts</NavLink> · <NavLink to="/mes-emprunts">Mes emprunts</NavLink>
    </nav>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<CatalogPage />} />
      <Route path="/items/:id" element={<ItemPage />} />
      <Route path="/loans/:id" element={<LoanPage />} />
      <Route path="/mes-prets" element={<MyLoansPage role="lender" />} />
      <Route path="/mes-emprunts" element={<MyLoansPage role="borrower" />} />
      <Route path="/users/:id" element={<UserPage />} />
    </Routes>
  )
}

export function App({ client }: { client: ApiClient }) {
  return (
    <ApiProvider client={client}>
      <BrowserRouter>
        <header>
          <strong>Entraide</strong> · le prêt entre voisins
          <AppNav />
        </header>
        <main>
          <AppRoutes />
        </main>
      </BrowserRouter>
    </ApiProvider>
  )
}
