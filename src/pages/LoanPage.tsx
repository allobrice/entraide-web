import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import type { Loan } from '../api/types.ts'
import { useAsync } from '../api/useAsync.ts'
import { formatDate, todayUtc } from '../components/dates.ts'
import { errorMessage } from '../components/errorMessage.ts'
import { extensionStatusLabels, loanStatusLabels } from '../components/loanLabels.ts'

type Role = 'lender' | 'borrower'

export function LoanPage() {
  const api = useApi()
  const { id = '' } = useParams()
  const [version, setVersion] = useState(0)
  const state = useAsync(
    () => Promise.all([api.getLoan(id), api.me()]).then(([detail, me]) => ({ ...detail, me: me.user })),
    [id, version],
  )

  return (
    <section>
      <Link to="/">← Catalogue</Link>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <article>
          <h1>
            Prêt : <Link to={`/items/${state.data.item.id}`}>{state.data.item.title}</Link>
          </h1>
          <p>
            Statut : <strong>{loanStatusLabels[state.data.loan.status]}</strong>
          </p>
          <p>
            Prêté par {state.data.lender.displayName} à {state.data.borrower.displayName}
          </p>
          <p>
            Du {formatDate(state.data.loan.startDate)} au {formatDate(state.data.loan.endDate)}
          </p>
          {state.data.loan.message !== null && <p>Message : « {state.data.loan.message} »</p>}
          {state.data.loan.refusalReason !== null && (
            <p>Motif du refus : {state.data.loan.refusalReason}</p>
          )}
          {state.data.loan.extension !== null && (
            <p>
              {extensionStatusLabels[state.data.loan.extension.status]} jusqu'au{' '}
              {formatDate(state.data.loan.extension.newEndDate)}
            </p>
          )}
          <LoanActions
            loan={state.data.loan}
            role={state.data.me.id === state.data.loan.lenderId ? 'lender' : 'borrower'}
            onChange={() => setVersion((v) => v + 1)}
          />
        </article>
      )}
    </section>
  )
}

function LoanActions({ loan, role, onChange }: { loan: Loan; role: Role; onChange: () => void }) {
  const api = useApi()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [refusing, setRefusing] = useState(false)
  const [reason, setReason] = useState('')
  const today = todayUtc()

  async function run(action: () => Promise<unknown>) {
    setError(null)
    setPending(true)
    try {
      await action()
      onChange()
    } catch (caught) {
      setError(errorMessage(caught, 'Ces dates chevauchent un autre prêt de cet objet.'))
    } finally {
      setPending(false)
    }
  }

  const isLender = role === 'lender'
  const isBorrower = role === 'borrower'
  const extensionRequested = loan.extension?.status === 'requested'
  const buttons: { label: string; action: () => Promise<unknown> }[] = []

  if (isLender && loan.status === 'requested' && !refusing)
    buttons.push({ label: 'Accepter la demande', action: () => api.acceptLoan(loan.id) })
  if (isBorrower && (loan.status === 'requested' || loan.status === 'accepted'))
    buttons.push({ label: 'Annuler la demande', action: () => api.cancelLoan(loan.id) })
  if (isLender && loan.status === 'accepted' && today >= loan.startDate)
    buttons.push({ label: "J'ai remis l'objet", action: () => api.handOverLoan(loan.id) })
  if (isLender && loan.status === 'handed_over')
    buttons.push({ label: "J'ai récupéré l'objet", action: () => api.returnLoan(loan.id) })
  if (isBorrower && loan.status === 'handed_over' && loan.extension === null && today <= loan.endDate)
    buttons.push({
      label: 'Demander une prolongation de 7 jours',
      action: () => api.requestExtension(loan.id),
    })
  if (isLender && loan.status === 'handed_over' && extensionRequested) {
    buttons.push({ label: 'Accepter la prolongation', action: () => api.acceptExtension(loan.id) })
    buttons.push({ label: 'Refuser la prolongation', action: () => api.refuseExtension(loan.id) })
  }

  return (
    <div>
      {isLender && loan.status === 'accepted' && today < loan.startDate && (
        <p>Vous pourrez indiquer la remise à partir du {formatDate(loan.startDate)}.</p>
      )}
      {isBorrower && loan.status === 'handed_over' && extensionRequested && (
        <p>En attente de la réponse du prêteur à votre demande de prolongation.</p>
      )}
      {buttons.map((button) => (
        <button key={button.label} type="button" disabled={pending} onClick={() => void run(button.action)}>
          {button.label}
        </button>
      ))}
      {isLender && loan.status === 'requested' &&
        (refusing ? (
          <form
            aria-label="Refuser la demande"
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = reason.trim()
              void run(() => api.refuseLoan(loan.id, trimmed === '' ? undefined : trimmed))
            }}
          >
            <label>
              Motif du refus (facultatif){' '}
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            <button type="submit" disabled={pending}>
              Confirmer le refus
            </button>
            <button type="button" onClick={() => setRefusing(false)}>
              Retour
            </button>
          </form>
        ) : (
          <button type="button" disabled={pending} onClick={() => setRefusing(true)}>
            Refuser la demande
          </button>
        ))}
      {error !== null && <p role="alert">{error}</p>}
    </div>
  )
}
