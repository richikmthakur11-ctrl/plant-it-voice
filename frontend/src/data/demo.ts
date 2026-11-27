import type { Product, Workspace } from '../types'

export const lowStockLimit = 5
export function loadDemo(): Workspace {
  const products: Product[] = [
    { id: 'SP', en: 'Snake Plant', bn: 'স্নেক প্ল্যান্ট', stock: 32, price: 250 },
    { id: 'MP', en: 'Money Plant', bn: 'মানি প্ল্যান্ট', stock: 46, price: 120 },
    { id: 'MO', en: 'Monstera', bn: 'মনস্টেরা', stock: 5, price: 650 },
    { id: 'AD', en: 'Adenium', bn: 'অ্যাডেনিয়াম', stock: 18, price: 350 },
    { id: 'PL', en: 'Peace Lily', bn: 'পিস লিলি', stock: 3, price: 320 },
  ]
  const now = new Date()
  const start = new Date(now).setHours(0, 0, 0, 0)
  const sales = products.map((p, i) => ({
    id: 'demo-' + i, productId: p.id, quantity: i % 2 + 1, total: p.price * (i % 2 + 1),
    at: Math.max(start, now.getTime() - (i + 1) * 17 * 60000),
  }))
  return { products, sales }
}
