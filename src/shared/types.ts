// Types shared by the Worker (src/worker) and the app (src/app).
// Amounts are integer cents.

export type TransactionKind = 'expense' | 'income'
export const TRANSACTION_KINDS: TransactionKind[] = ['expense', 'income']

export interface Category {
  id: string
  name: string
  hue: number
  budget: number
  spent?: number
  createdAt: number
  updatedAt: number
}

export interface Transaction {
  id: string
  label: string
  amount: number
  kind: TransactionKind
  categoryId: string | null
  categoryName?: string | null
  categoryHue?: number | null
  date: string
  note: string | null
  createdAt: number
  updatedAt: number
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  targetDate: string | null
  hue: number
  note: string | null
  createdAt: number
  updatedAt: number
}

export interface Me {
  user: { sub: string; name?: string; email?: string; picture?: string }
  workspace: { name: string; seededAt: number | null }
  capabilities: { database: boolean; auth: 'freebuff' | 'development' | 'demo' | 'account' }
}

export interface CashflowPoint {
  label: string
  income: number
  expense: number
}

export interface Overview {
  kpis: {
    income: number
    expense: number
    expenseLast: number
    savings: number
    savingsLast: number
    savingsRate: number
  }
  cashflow: CashflowPoint[]
  categories: { id: string; name: string; hue: number; budget: number; spent: number }[]
  recentTransactions: Transaction[]
  goals: Goal[]
  totals: { saved: number; target: number; budget: number; budgetSpent: number }
}
