import type { Rating } from '../api/types.ts'

const averageFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export function formatRating(rating: Rating): string {
  if (rating.average === null || rating.count === 0) return "Pas encore d'avis"
  const count = rating.count === 1 ? '1 avis' : `${rating.count} avis`
  return `${averageFormat.format(rating.average)}/5 (${count})`
}

export function RatingSummary({ label, rating }: { label: string; rating: Rating }) {
  return (
    <p>
      {label} : <strong>{formatRating(rating)}</strong>
    </p>
  )
}
