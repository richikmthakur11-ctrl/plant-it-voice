import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/workspace'
import type { Entry, Product, Translate } from '../types'

export function Confirmation({entry, products, t, close, confirm}: {entry: Entry; products: Product[]; t: Translate; close: ()=>void; confirm: (e: Entry, key: string, price: number)=>Promise<void>}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft,setDraft] = useState(entry)
  const [editing,setEditing] = useState(false)
  const [key] = useState(()=>crypto.randomUUID())
  const [busy,setBusy] = useState(false)
  const [uncertain,setUncertain] = useState(false)
  const [error,setError] = useState('')
  const locked = useRef(false)
  const attemptedPrice = useRef<number|null>(null)
  async function submit() {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    attemptedPrice.current ??= p.pricePaise
    try { await confirm(draft,key,attemptedPrice.current) }
    catch (cause) {
      const unknown = !(cause instanceof ApiError) || cause.status >= 500
      setUncertain(unknown)
      if (!unknown) attemptedPrice.current = null
      setError(unknown ? t('Save status unknown. Retry this same entry to check it safely.','সংরক্ষণ নিশ্চিত নয়। একই এন্ট্রি আবার চেষ্টা করুন।') :
        cause.message === 'Insufficient stock' ? t('Insufficient stock. Correct the quantity.','স্টক কম। পরিমাণ সংশোধন করুন।') :
        t('Entry rejected. Close and refresh the inventory before reviewing again.','এন্ট্রি গৃহীত হয়নি। বন্ধ করে স্টক রিফ্রেশ করে আবার যাচাই করুন।'))
    } finally { locked.current = false; setBusy(false) }
  }
  useEffect(()=>{dialog.current?.showModal()},[])
  const p = products.find(p=>p.id===draft.productId)!
  const valid = Number.isSafeInteger(draft.quantity) && draft.quantity >= 1 && draft.quantity <= 9999
  const short = draft.kind==='sale' && p.stock < draft.quantity
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}} aria-labelledby="confirm-title"><small className="overline">{t('TRANSACTION REVIEW','লেনদেন যাচাই')}</small>
    <h2 id="confirm-title">{draft.kind==='sale'?t('Review sale','বিক্রি যাচাই করুন'):t('Review stock entry','স্টক যাচাই করুন')}</h2>
    {editing ? <><label>{t('Plant','গাছ')}<select disabled={busy || uncertain} value={p.id} onChange={e=>setDraft({...draft, productId:e.target.value})}>{products.map(x=><option key={x.id} value={x.id}>{t(x.en,x.bn)}</option>)}</select></label>
    <label>{t('Quantity','পরিমাণ')}<input disabled={busy || uncertain} type="number" min="1" max="9999" value={draft.quantity || ''} onChange={e=>setDraft({...draft,quantity:Number(e.target.value)})}/></label></> :
    <p>{t(p.en,p.bn)} × {draft.quantity}</p>}
    {draft.kind==='sale' && <p>{t('Sale total','মোট বিক্রি')} · ₹{valid ? (draft.quantity*(attemptedPrice.current ?? p.pricePaise)/100).toFixed(2) : '—'}</p>}
    <p>{t('Available stock','বর্তমান স্টক')} · {p.stock}</p>
    {error && <p role="alert">{error}</p>}
    {short && !uncertain && <p role="alert">{t('Insufficient stock. Correct the quantity before confirming.','স্টক কম। পরিমাণ সংশোধন করুন।')}</p>}
    <div className="actions"><button className="primary" disabled={busy || !valid || (short && !uncertain)} onClick={submit}>{busy?t('Saving…','সংরক্ষণ হচ্ছে…'):uncertain?t('Retry','আবার চেষ্টা'):t('Confirm','নিশ্চিত করুন')}</button>
    {!editing && !uncertain && <button disabled={busy} onClick={()=>setEditing(true)}>{t('Correct','সংশোধন')}</button>}<button disabled={busy} onClick={close}>{t('Cancel','বাতিল')}</button></div>
  </dialog>
}
