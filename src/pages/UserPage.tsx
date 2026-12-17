import { Link, useParams } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import { useAsync } from '../api/useAsync.ts'
import { RatingSummary } from '../components/RatingSummary.tsx'

const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function UserPage() {
  const api = useApi()
  const { id = '' } = useParams()
  const state = useAsync(() => api.getUser(id), [id])

  return (
    <section>
      <Link to="/">← Catalogue</Link>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <article>
          <h1>{state.data.user.displayName}</h1>
          <p>{state.data.user.neighborhood}</p>
          <RatingSummary label="Note moyenne" rating={state.data.rating} />
          <h2>Avis reçus</h2>
          {state.data.reviews.length === 0 ? (
            <p>Aucun avis visible pour le moment.</p>
          ) : (
            <ul aria-label="Avis reçus">
              {state.data.reviews.map((review) => (
                <li key={review.id}>
                  <strong>{review.rating}/5</strong>
                  {review.comment !== null && <> · « {review.comment} »</>} ·{' '}
                  {dateTimeFormat.format(new Date(review.createdAt))}
                </li>
              ))}
            </ul>
          )}
        </article>
      )}
    </section>
  )
}
