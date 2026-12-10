// Amounts are stored as whole ariary (MGA), the currency used in Madagascar.
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

export const money = (ariary: number) => `${number.format(Math.round(ariary || 0))}\u00a0Ar`

export function moneyCompact(ariary: number): string {
  const value = Math.abs(ariary || 0)
  if (value >= 1_000_000_000) return `${number.format(Math.round((ariary / 1_000_000_000) * 10) / 10)}\u00a0Md\u00a0Ar`
  if (value >= 1_000_000) return `${number.format(Math.round((ariary / 1_000_000) * 10) / 10)}\u00a0M\u00a0Ar`
  if (value >= 1_000) return `${number.format(Math.round(ariary / 1_000))}\u00a0k\u00a0Ar`
  return money(ariary)
}

/** Whole ariary to the plain string an <input type="number"> expects. */
export const amountInput = (ariary: number) => String(Math.round(ariary || 0))

/** Parses "12 500" or "12500,50" into whole ariary. */
export function parseAmount(value: string): number {
  const clean = value.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')
  const parsed = Number(clean)
  return Number.isFinite(parsed) ? Math.round(parsed) : 0
}

export const percent = (value: number) => Math.round((value || 0) * 100)

export function shortDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export function longDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
}

export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00`)
  const label = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function monthYear(value: string | null): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

export const monthValue = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export const todayInput = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
