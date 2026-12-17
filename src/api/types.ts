// Types repris de openapi.yaml 0.2.0 (entraide-api). À tenir alignés sur le contrat.
export interface User {
  id: string
  displayName: string
  neighborhood: string
}

export type ItemCategory = 'tools' | 'garden' | 'kitchen' | 'leisure' | 'kids'

export interface Item {
  id: string
  ownerId: string
  title: string
  description: string
  category: ItemCategory
  /** ISO 8601 UTC */
  createdAt: string
}

/** Note moyenne des avis visibles, arrondie au dixième ; `average` est null sans avis visible. */
export interface Rating {
  average: number | null
  count: number
}

export interface ItemDetail {
  item: Item
  owner: User
  ownerRating: Rating
}

export type LoanStatus = 'requested' | 'accepted' | 'refused' | 'cancelled' | 'handed_over' | 'returned'

export type LoanExtensionStatus = 'requested' | 'accepted' | 'refused'

export interface LoanExtension {
  status: LoanExtensionStatus
  /** YYYY-MM-DD */
  newEndDate: string
  /** ISO 8601 UTC */
  requestedAt: string
}

export interface Loan {
  id: string
  itemId: string
  lenderId: string
  borrowerId: string
  /** YYYY-MM-DD */
  startDate: string
  /** YYYY-MM-DD, inclut la prolongation acceptée */
  endDate: string
  message: string | null
  refusalReason: string | null
  status: LoanStatus
  /** Calculé par l'API : handed_over et endDate < aujourd'hui (UTC). */
  overdue: boolean
  extension: LoanExtension | null
  /** ISO 8601 UTC */
  createdAt: string
  handedOverAt: string | null
  returnedAt: string | null
}

export type LoanRole = 'lender' | 'borrower'

export interface LoanRequestInput {
  startDate: string
  endDate: string
  message?: string
}

export interface LoanDetail {
  loan: Loan
  item: Item
  lender: User
  borrower: User
}

export interface Review {
  id: string
  loanId: string
  authorId: string
  targetId: string
  /** Entier de 1 à 5 */
  rating: number
  /** 500 caractères au plus */
  comment: string | null
  /** ISO 8601 UTC */
  createdAt: string
}

export interface ReviewInput {
  rating: number
  comment?: string
}

export interface LoanReviews {
  /** Avis visibles du prêt */
  reviews: Review[]
  /** Avis de l'utilisateur courant, visible ou non */
  mine: Review | null
}

export interface UserProfile {
  user: User
  rating: Rating
  /** Avis visibles reçus */
  reviews: Review[]
}

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'INVALID_REQUEST'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'INVALID_STATE'

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string }
}
