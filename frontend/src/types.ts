export type Product = { id: string; en: string; bn: string; stock: number; price: number }
export type Entry = { kind: 'sale' | 'stock'; productId: string; quantity: number }
export type Sale = { id: string; productId: string; quantity: number; total: number; at: number }
export type Workspace = { products: Product[]; sales: Sale[] }
export type Translate = (english: string, bengali: string) => string
