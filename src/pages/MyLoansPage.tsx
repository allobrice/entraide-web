import { Link } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import type { LoanRole } from '../api/types.ts'
import { useAsync } from '../api/useAsync.ts'
import { formatDate } from '../components/dates.ts'
import { loanStatusLabels } from '../components/loanLabels.ts'
import { OverdueBadge } from '../components/OverdueBadge.tsx'

const texts: Record<LoanRole, { title: string; empty: string; other: string }> = {
  lender: { title: 'Mes prêts', empty: 'Vous ne prêtez aucun objet pour le moment.', other: 'Prêté à' },
  borrower: { title: 'Mes emprunts', empty: "Vous n'avez rien emprunté pour le moment.", other: 'Emprunté à' },
}

/** Liste des prêts de l'utilisateur pour un rôle, dans l'ordre de l'API (retards d'abord). */
export function MyLoansPage({ role }: { role: LoanRole }) {
  const api = useApi()
  const state = useAsync(async () => {
    const { loans } = await api.listLoans(role)
    // L'ordre vient de l'API : on garde celui de `loans`, sans retrier.
    return Promise.all(loans.map((loan) => api.getLoan(loan.id)))
  }, [role])
  const text = texts[role]

  return (
    <section>
      <h1>{text.title}</h1>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' &&
        (state.data.length === 0 ? (
          <p>{text.empty}</p>
        ) : (
          <ul aria-label={text.title}>
            {state.data.map(({ loan, item, lender, borrower }) => {
              const other = role === 'lender' ? borrower : lender
              return (
                <li key={loan.id}>
                  <Link to={`/loans/${loan.id}`}>{item.title}</Link> · {text.other} {other.displayName} · du{' '}
                  {formatDate(loan.startDate)} au {formatDate(loan.endDate)} · {loanStatusLabels[loan.status]}{' '}
                  <OverdueBadge loan={loan} />
                </li>
              )
            })}
          </ul>
        ))}
    </section>
  )
}
