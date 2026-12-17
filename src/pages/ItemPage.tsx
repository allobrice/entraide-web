import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import type { Item, LoanRequestInput } from '../api/types.ts'
import { useAsync } from '../api/useAsync.ts'
import { categoryLabels } from '../components/categoryLabels.ts'
import { loanDatesError, MAX_LOAN_DAYS, todayUtc } from '../components/dates.ts'
import { errorMessage } from '../components/errorMessage.ts'
import { RatingSummary } from '../components/RatingSummary.tsx'

export function ItemPage() {
  const api = useApi()
  const { id = '' } = useParams()
  const state = useAsync(
    () => Promise.all([api.getItem(id), api.me()]).then(([detail, me]) => ({ ...detail, me: me.user })),
    [id],
  )

  return (
    <section>
      <Link to="/">← Catalogue</Link>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <>
          <article>
            <h1>{state.data.item.title}</h1>
            <p>{categoryLabels[state.data.item.category]}</p>
            <p>{state.data.item.description}</p>
            <p>
              Prêté par <Link to={`/users/${state.data.owner.id}`}>{state.data.owner.displayName}</Link> (
              {state.data.owner.neighborhood})
            </p>
            <RatingSummary label="Note du prêteur" rating={state.data.ownerRating} />
          </article>
          {state.data.item.ownerId === state.data.me.id ? (
            <p>C'est votre objet : vous recevrez les demandes de prêt.</p>
          ) : (
            <LoanRequestForm item={state.data.item} />
          )}
        </>
      )}
    </section>
  )
}

function LoanRequestForm({ item }: { item: Item }) {
  const api = useApi()
  const navigate = useNavigate()
  const today = todayUtc()
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid = loanDatesError(startDate, endDate, todayUtc())
    if (invalid !== null) {
      setError(invalid)
      return
    }
    const input: LoanRequestInput = { startDate, endDate }
    if (message.trim() !== '') input.message = message.trim()
    setError(null)
    setPending(true)
    try {
      const { loan } = await api.requestLoan(item.id, input)
      void navigate(`/loans/${loan.id}`)
    } catch (caught) {
      setError(errorMessage(caught, 'Ces dates sont déjà prises pour cet objet : choisissez-en d’autres.'))
      setPending(false)
    }
  }

  return (
    <form aria-label="Demander ce prêt" onSubmit={(event) => void submit(event)} noValidate>
      <h2>Emprunter cet objet</h2>
      <p>Durée de {MAX_LOAN_DAYS} jours au plus.</p>
      <label>
        Date de début{' '}
        <input
          type="date"
          min={today}
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
      </label>
      <label>
        Date de retour{' '}
        <input
          type="date"
          min={startDate === '' ? today : startDate}
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </label>
      <label>
        Message (facultatif){' '}
        <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      {error !== null && <p role="alert">{error}</p>}
      <button type="submit" disabled={pending}>
        Envoyer la demande
      </button>
    </form>
  )
}
