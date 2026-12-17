import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import type { Loan, Review, User } from '../api/types.ts'
import { useAsync } from '../api/useAsync.ts'
import { daysBetween, formatDate, todayUtc } from '../components/dates.ts'
import { errorMessage } from '../components/errorMessage.ts'
import { extensionStatusLabels, loanStatusLabels } from '../components/loanLabels.ts'
import { OverdueBadge } from '../components/OverdueBadge.tsx'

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
            Statut : <strong>{loanStatusLabels[state.data.loan.status]}</strong>{' '}
            <OverdueBadge loan={state.data.loan} />
          </p>
          <p>
            Prêté par <Link to={`/users/${state.data.lender.id}`}>{state.data.lender.displayName}</Link> à{' '}
            <Link to={`/users/${state.data.borrower.id}`}>{state.data.borrower.displayName}</Link>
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
          {state.data.loan.status === 'returned' && (
            <LoanReviewsSection
              loan={state.data.loan}
              other={state.data.me.id === state.data.loan.lenderId ? state.data.borrower : state.data.lender}
            />
          )}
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

const REVIEW_DAYS = 14
const MAX_COMMENT = 500
const ratingLabels: Record<number, string> = {
  5: '5 — Excellent',
  4: '4 — Très bien',
  3: '3 — Bien',
  2: '2 — Moyen',
  1: '1 — Mauvais',
}

/** Avis d'un prêt rendu : facultatifs, jamais bloquants. */
function LoanReviewsSection({ loan, other }: { loan: Loan; other: User }) {
  const api = useApi()
  const [version, setVersion] = useState(0)
  const state = useAsync(() => api.listLoanReviews(loan.id), [loan.id, version])
  const open = loan.returnedAt !== null && daysBetween(loan.returnedAt.slice(0, 10), todayUtc()) <= REVIEW_DAYS

  return (
    <section aria-label="Avis">
      <h2>Avis</h2>
      {state.status === 'loading' && <p>Chargement des avis…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <>
          {state.data.mine !== null ? (
            <p>
              Votre avis : <strong>{state.data.mine.rating}/5</strong>
              {state.data.mine.comment !== null && <> · « {state.data.mine.comment} »</>}
            </p>
          ) : open ? (
            <ReviewForm loanId={loan.id} other={other} onDone={() => setVersion((v) => v + 1)} />
          ) : (
            <p>Le délai de {REVIEW_DAYS} jours pour donner un avis est dépassé.</p>
          )}
          <OtherReview
            review={state.data.reviews.find((review) => review.authorId === other.id) ?? null}
            other={other}
            open={open}
          />
        </>
      )}
    </section>
  )
}

function OtherReview({
  review,
  other,
  open,
}: {
  review: Review | null
  other: User
  open: boolean
}) {
  if (review !== null)
    return (
      <p>
        Avis de {other.displayName} : <strong>{review.rating}/5</strong>
        {review.comment !== null && <> · « {review.comment} »</>}
      </p>
    )
  if (!open) return <p>{other.displayName} n'a pas donné d'avis.</p>
  return (
    <p>
      L'avis de {other.displayName} sera visible quand vous aurez tous les deux donné le vôtre, ou{' '}
      {REVIEW_DAYS} jours après le retour.
    </p>
  )
}

function ReviewForm({ loanId, other, onDone }: { loanId: string; other: User; onDone: () => void }) {
  const api = useApi()
  const [rating, setRating] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(rating)
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      setError('Choisissez une note de 1 à 5.')
      return
    }
    const trimmed = comment.trim()
    if (trimmed.length > MAX_COMMENT) {
      setError(`Le commentaire ne doit pas dépasser ${MAX_COMMENT} caractères.`)
      return
    }
    setError(null)
    setPending(true)
    try {
      await api.createReview(loanId, trimmed === '' ? { rating: value } : { rating: value, comment: trimmed })
      onDone()
    } catch (caught) {
      setError(errorMessage(caught))
      setPending(false)
    }
  }

  return (
    <form aria-label="Donner un avis" onSubmit={(event) => void submit(event)} noValidate>
      <p>Donnez votre avis sur {other.displayName} (facultatif).</p>
      <label>
        Note{' '}
        <select value={rating} onChange={(event) => setRating(event.target.value)}>
          <option value="">Choisir…</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {ratingLabels[n]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Commentaire (facultatif){' '}
        <textarea
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>
      <small>
        {comment.length}/{MAX_COMMENT}
      </small>
      {error !== null && <p role="alert">{error}</p>}
      <button type="submit" disabled={pending}>
        Publier mon avis
      </button>
    </form>
  )
}
