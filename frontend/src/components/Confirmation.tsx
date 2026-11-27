import { useEffect, useRef, useState } from 'react'
import type { Entry, Product, Translate } from '../types'

export function Confirmation({entry, products, t, close, confirm}: {entry: Entry; products: Product[]; t: Translate; close: ()=>void; confirm: (e: Entry)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft,setDraft] = useState(entry)
  const [editing,setEditing] = useState(false)
  useEffect(()=>{dialog.current?.showModal()},[])
  const p = products.find(p=>p.id===draft.productId)!
  const valid = Number.isSafeInteger(draft.quantity) && draft.quantity >= 1 && draft.quantity <= 9999
  const short = draft.kind==='sale' && p.stock < draft.quantity
  return <dialog ref={dialog} onCancel={close} aria-labelledby="confirm-title"><small className="overline">{t('DEMO TRANSACTION','ডেমো লেনদেন')}</small>
    <h2 id="confirm-title">{draft.kind==='sale'?t('Review sale','বিক্রি যাচাই করুন'):t('Review stock entry','স্টক যাচাই করুন')}</h2>
    {editing ? <><label>{t('Plant','গাছ')}<select value={p.id} onChange={e=>setDraft({...draft, productId:e.target.value})}>{products.map(x=><option key={x.id} value={x.id}>{t(x.en,x.bn)}</option>)}</select></label>
    <label>{t('Quantity','পরিমাণ')}<input type="number" min="1" max="9999" value={draft.quantity || ''} onChange={e=>setDraft({...draft,quantity:Number(e.target.value)})}/></label></> :
    <p>{t(p.en,p.bn)} × {draft.quantity}</p>}
    {draft.kind==='sale' && <p>{t('Sale total','মোট বিক্রি')} · ₹{valid ? draft.quantity*p.price : '—'}</p>}
    <p>{t('Available stock','বর্তমান স্টক')} · {p.stock}</p>
    {short && <p role="alert">{t('Insufficient stock. Correct the quantity before confirming.','স্টক কম। পরিমাণ সংশোধন করুন।')}</p>}
    <div className="actions"><button className="primary" disabled={!valid || short} onClick={()=>confirm(draft)}>{t('Confirm','নিশ্চিত করুন')}</button>
    {!editing && <button onClick={()=>setEditing(true)}>{t('Correct','সংশোধন')}</button>}<button onClick={close}>{t('Cancel','বাতিল')}</button></div>
  </dialog>
}
