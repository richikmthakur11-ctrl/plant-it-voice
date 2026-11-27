export type Product = { id: string; en: string; bn: string; stock: number; pricePaise: number }
export type Entry = { kind: 'sale' | 'stock'; productId: string; quantity: number }
export type Sale = { id: string; productId: string; quantity: number; totalPaise: number; at: number }
export type Workspace = { products: Product[]; sales: Sale[]; totalInventory: number; lowStockCount: number; lowStockLimit: number
  report: { day: string; revenuePaise: number; saleCount: number; byProduct: {productId: string; revenuePaise: number}[] } }
export type Translate = (english: string, bengali: string) => string
