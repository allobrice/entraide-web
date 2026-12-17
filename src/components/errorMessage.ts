import { ApiError } from '../api/client.ts'

/** Message à afficher pour une erreur d'appel à l'API. */
export function errorMessage(error: unknown, conflictMessage?: string): string {
  if (error instanceof ApiError && error.code === 'CONFLICT' && conflictMessage !== undefined)
    return conflictMessage
  if (error instanceof Error) return error.message
  return String(error)
}
