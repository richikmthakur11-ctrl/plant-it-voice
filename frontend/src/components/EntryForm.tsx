import { useEffect,useRef,useState } from 'react'
import { interpretCommand } from '../services/workspace'
import type { Entry, Product, Translate } from '../types'

export function EntryForm({kind, products, t, review}: {kind: Entry['kind']; products: Product[]; t: Translate; review: (entry: Entry)=>void}) {
  const [error,setError]=useState('')
  const revision=useRef(0)
  useEffect(()=>()=>{revision.current++},[kind])
  const [loading,setLoading]=useState(false)
  return <form className="card pad entry" onChange={()=>{revision.current++;setLoading(false);setError('')}} onSubmit={async e=>{
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const entry = {kind,productId:String(fields.get('plant')),quantity:Number(fields.get('quantity'))}
    const token=++revision.current
    const amount = fields.get('amount')
    if (!amount) {review(entry);return}
    const basis = fields.get('basis')
    const text = [kind==='sale'?'sell':'add',entry.quantity,entry.productId,'for',amount,'rupees',basis].join(' ')
    setLoading(true);setError('')
    try {
      const result=await interpretCommand(text,t('en','bn') as 'en'|'bn')
      if(token!==revision.current)return
      if (result.preview) review({...entry,preview:result.preview})
      else setError(result.message)
    } catch {if(token===revision.current)setError(t('Could not review entry. Retry.','যাচাই করা যায়নি। আবার চেষ্টা করুন।'))}
    finally {if(token===revision.current)setLoading(false)}
  }}>
    <h2>{kind === 'sale' ? t('Manual sale','বিক্রি লিখুন') : t('Add stock','স্টক যোগ করুন')}</h2>
    <label>{t('Plant','গাছ')}<select name="plant">{products.map(p=><option key={p.id} value={p.id}>{t(p.en,p.bn)}</option>)}</select></label>
    <label>{t('Quantity','পরিমাণ')}<input type="number" name="quantity" min="1" max="9999" step="1" defaultValue="1" required/></label>
    <label>{kind==='sale'?t('Optional selling price (₹)','ঐচ্ছিক বিক্রয়মূল্য (₹)'):t('Optional purchase cost (₹)','ঐচ্ছিক ক্রয়মূল্য (₹)')}<input name="amount" type="number" min="0.01" max="1000000" step="0.01"/></label>
    <label>{t('Amount means','দামের ধরন')}<select name="basis" defaultValue=""><option value="">{t('Choose for a supplied amount','দাম দিলে বেছে নিন')}</option><option value="each">{t('Per plant','প্রতিটি')}</option><option value="total">{t('Entire transaction','সম্পূর্ণ লেনদেন')}</option></select></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={loading}>{t('Review entry','এন্ট্রি দেখুন')}</button>
  </form>
}
