export type Product = { id: string; en: string; bn: string; stock: number; pricePaise: number }
export type Price = {basis:'unit'|'total'; amountPaise:number}
export type CommandPreview = { priceBasis:'catalog'|'unit'|'total'|'none'; explicitPrice:Price|null; productId: string; quantity: number; unitPricePaise: number|null; totalPaise: number|null; stockAfter: number }
export type Interpretation = {
  intent: 'RECORD_SALE'|'ADD_STOCK'|'CHECK_STOCK'|'DAILY_REVENUE'|null
  preview: CommandPreview|null
  requiresConfirmation: boolean
  requiresClarification: boolean
  missingInformation: string[]
  message: string
}
export type Entry = { kind: 'sale' | 'stock'; productId: string; quantity: number; preview?: CommandPreview }
export type Sale = { id: string; productId: string; quantity: number; totalPaise: number; at: number }
export type Workspace = { products: Product[]; sales: Sale[]; totalInventory: number; lowStockCount: number; lowStockLimit: number
  report: { day: string; revenuePaise: number; saleCount: number; byProduct: {productId: string; revenuePaise: number}[] } }
export type Translate = (english: string, bengali: string) => string
