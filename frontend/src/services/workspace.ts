import type { Entry, Interpretation, Workspace } from '../types'

export class ApiError extends Error {
  constructor(public status: number, detail: string) { super(detail) }
}

async function request<T = Workspace>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api/' + path, {
    cache: 'no-store', signal: AbortSignal.timeout(12000), ...options,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(response.status, typeof body.detail === 'string' ? body.detail : 'Invalid entry')
  }
  return response.json()
}

export const loadWorkspace = () => request('dashboard')

export function interpretCommand(text: string, language: 'en'|'bn') {
  return request<Interpretation>('commands/interpret', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({text, language}),
  })
}

export function saveEntry(entry: Entry, requestId: string, pricePaise: number) {
  const sale = entry.kind === 'sale'
  return request(sale ? 'sales' : 'inventory/restock', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: entry.productId, quantity: entry.quantity, requestId,
      ...(entry.preview?.explicitPrice
        ? { [sale ? 'sellingPrice' : 'purchaseCost']: entry.preview.explicitPrice }
        : sale ? { expectedPricePaise: pricePaise } : {}) }),
  })
}
