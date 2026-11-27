import type { Entry, Product, Translate } from '../types'

export function EntryForm({kind, products, t, review}: {kind: Entry['kind']; products: Product[]; t: Translate; review: (entry: Entry)=>void}) {
  return <form className="card pad entry" onSubmit={e=>{
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    review({ kind, productId: String(fields.get('plant')), quantity: Number(fields.get('quantity')) })
  }}>
    <h2>{kind === 'sale' ? t('Manual sale','বিক্রি লিখুন') : t('Add stock','স্টক যোগ করুন')}</h2>
    <label>{t('Plant','গাছ')}<select name="plant">{products.map(p=><option key={p.id} value={p.id}>{t(p.en,p.bn)}</option>)}</select></label>
    <label>{t('Quantity','পরিমাণ')}<input type="number" name="quantity" min="1" max="9999" step="1" defaultValue="1" required/></label>
    <button className="primary">{t('Review entry','এন্ট্রি দেখুন')}</button>
  </form>
}
