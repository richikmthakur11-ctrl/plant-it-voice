import type { Entry, Workspace } from '../types'

// The UI consumes one snapshot. A future API can return the same shape after a write.
export function applyEntry(state: Workspace, entry: Entry): Workspace {
  const product = state.products.find(p => p.id === entry.productId)
  const { quantity } = entry
  if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999)
    throw new Error('quantity')
  if (entry.kind === 'sale' && quantity > product.stock) throw new Error('stock')
  const change = entry.kind === 'sale' ? -quantity : quantity
  const products = state.products.map(p => p.id === product.id ? { ...p, stock: p.stock + change } : p)
  const sales = entry.kind === 'sale' ? [{
    id: crypto.randomUUID(), productId: product.id, quantity, total: product.price * quantity, at: Date.now(),
  }, ...state.sales] : state.sales
  return { products, sales }
}
