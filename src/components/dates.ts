// Dates calendaires du contrat : YYYY-MM-DD, « aujourd'hui » s'entend en UTC.
const DAY_MS = 24 * 60 * 60 * 1000

export const MAX_LOAN_DAYS = 14
export const EXTENSION_DAYS = 7

export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

function toUtcMs(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`)
}

/** Nombre de jours de `from` à `to` (négatif si `to` précède `from`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10)
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(date: string): string {
  return dateFormat.format(new Date(toUtcMs(date)))
}

/** Erreur de saisie d'une demande de prêt, ou null si les dates conviennent. */
export function loanDatesError(startDate: string, endDate: string, today: string): string | null {
  if (startDate === '' || endDate === '') return 'Indiquez les dates de début et de retour.'
  if (startDate < today) return 'La date de début ne peut pas être passée.'
  if (endDate < startDate) return 'La date de retour doit suivre la date de début.'
  if (daysBetween(startDate, endDate) > MAX_LOAN_DAYS)
    return `Un prêt dure ${MAX_LOAN_DAYS} jours au plus.`
  return null
}
