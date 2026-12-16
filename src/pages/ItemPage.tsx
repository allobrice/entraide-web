import { Link, useParams } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import { useAsync } from '../api/useAsync.ts'
import { categoryLabels } from '../components/categoryLabels.ts'

export function ItemPage() {
  const api = useApi()
  const { id = '' } = useParams()
  const state = useAsync(() => api.getItem(id), [id])

  return (
    <section>
      <Link to="/">← Catalogue</Link>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <article>
          <h1>{state.data.item.title}</h1>
          <p>{categoryLabels[state.data.item.category]}</p>
          <p>{state.data.item.description}</p>
          <p>
            Prêté par {state.data.owner.displayName} ({state.data.owner.neighborhood})
          </p>
        </article>
      )}
    </section>
  )
}
