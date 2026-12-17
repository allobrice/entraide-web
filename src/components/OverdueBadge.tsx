import type { Loan } from '../api/types.ts'

/** Badge « En retard » : `overdue` est calculé par l'API. */
export function OverdueBadge({ loan }: { loan: Loan }) {
  if (!loan.overdue) return null
  return (
    <strong className="badge badge-overdue">
      En retard
    </strong>
  )
}
