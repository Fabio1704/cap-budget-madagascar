import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Category, Goal, Me, Overview, Transaction } from '../../shared/types'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {}
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...rest,
    headers: {
      accept: 'application/json',
      ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(rest.headers ?? {}),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  if (!response.ok) {
    let message = response.statusText
    let code: string | undefined
    try {
      const body = (await response.json()) as { error?: string; message?: string }
      message = body.message ?? body.error ?? message
      code = body.error
    } catch {
      /* no body */
    }
    throw new ApiError(response.status, message, code)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

// Backup: downloads the JSON copy of the current space as a file.
export async function downloadBackup(): Promise<void> {
  const response = await fetch('/api/export', { credentials: 'same-origin' })
  if (!response.ok) throw new ApiError(response.status, 'La sauvegarde n’a pas pu être créée.')
  const disposition = response.headers.get('content-disposition') ?? ''
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'cap-sauvegarde.json'
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

// Queries

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/me'), retry: false, staleTime: 60_000 })
export const useOverview = () => useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/overview') })

export interface TransactionsQuery {
  q?: string
  kind?: string
  categoryId?: string
  month?: string
}

export const useTransactions = (query: TransactionsQuery) =>
  useQuery({
    queryKey: ['transactions', query],
    queryFn: () => {
      const params = new URLSearchParams()
      if (query.q) params.set('q', query.q)
      if (query.kind) params.set('kind', query.kind)
      if (query.categoryId) params.set('categoryId', query.categoryId)
      if (query.month) params.set('month', query.month)
      return api<{ items: Transaction[]; totals: { expense: number; income: number } }>(`/transactions?${params}`)
    },
    placeholderData: (previous) => previous,
  })

export const useCategories = (month?: string) =>
  useQuery({
    queryKey: ['categories', month ?? 'current'],
    queryFn: () => api<{ items: Category[]; month: string }>(`/categories${month ? `?month=${month}` : ''}`),
  })

export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => api<{ items: Goal[] }>('/goals') })

export interface SearchResults {
  transactions: { id: string; label: string; amount: number; kind: string; date: string; categoryName: string | null }[]
  categories: { id: string; name: string; hue: number }[]
  goals: { id: string; name: string; target: number; saved: number; hue: number }[]
}

export const useSearch = (q: string) =>
  useQuery({
    queryKey: ['search', q],
    queryFn: () => api<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length > 0,
    staleTime: 10_000,
  })

// Mutations. Each invalidates the lists it can affect.

export function useInvalidate() {
  const client = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] })))
}

export function useApiMutation<TInput, TResult>(
  run: (input: TInput) => Promise<TResult>,
  invalidates: string[],
  options?: { onSuccess?: (result: TResult, input: TInput) => void },
) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: run,
    onSuccess: async (result, input) => {
      await invalidate(...invalidates)
      options?.onSuccess?.(result, input)
    },
  })
}
