import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../api/ApiContext.tsx'
import type { ItemCategory } from '../api/types.ts'
import { useAsync } from '../api/useAsync.ts'
import { categoryLabels } from '../components/categoryLabels.ts'

const categories: readonly ItemCategory[] = ['tools', 'garden', 'kitchen', 'leisure', 'kids']

export function CatalogPage() {
  const api = useApi()
  const [category, setCategory] = useState<ItemCategory | undefined>(undefined)
  const state = useAsync(() => api.listItems(category), [category])

  return (
    <section>
      <h1>Objets à emprunter</h1>
      <label>
        Catégorie{' '}
        <select
          value={category ?? ''}
          onChange={(event) => {
            const value = categories.find((c) => c === event.target.value)
            setCategory(value)
          }}
        >
          <option value="">Toutes</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabels[c]}
            </option>
          ))}
        </select>
      </label>
      {state.status === 'loading' && <p>Chargement…</p>}
      {state.status === 'error' && <p role="alert">Erreur : {state.error.message}</p>}
      {state.status === 'success' && (
        <ul>
          {state.data.items.map((item) => (
            <li key={item.id}>
              <Link to={`/items/${item.id}`}>{item.title}</Link> · {categoryLabels[item.category]}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
