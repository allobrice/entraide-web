import type { LoanExtensionStatus, LoanStatus } from '../api/types.ts'

export const loanStatusLabels: Record<LoanStatus, string> = {
  requested: 'Demande en attente',
  accepted: 'Demande acceptée',
  refused: 'Demande refusée',
  cancelled: 'Annulé',
  handed_over: 'Objet remis',
  returned: 'Objet rendu',
}

export const extensionStatusLabels: Record<LoanExtensionStatus, string> = {
  requested: 'Prolongation demandée',
  accepted: 'Prolongation acceptée',
  refused: 'Prolongation refusée',
}
