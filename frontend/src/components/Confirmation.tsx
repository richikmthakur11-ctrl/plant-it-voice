import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ApiError, interpretCommand } from '../services/workspace'
import type { Entry, Product, Translate } from '../types'

import type { Speech } from '../services/useSpeech'
import { SpeechControls } from './SpeechControls'

export function Confirmation({speech, language, entry, products, t, close, confirm}: {speech:Speech; language: 'en'|'bn'; entry: Entry; products: Product[]; t: Translate; close: ()=>void; confirm: (e: Entry, key: string, price: number)=>Promise<void>}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft,setDraft] = useState(entry)
  const [editing,setEditing] = useState(false)
  const [key,setKey] = useState(()=>crypto.randomUUID())
  const [busy,setBusy] = useState(false)
  const [uncertain,setUncertain] = useState(false)
  const [error,setError] = useState('')
  const locked = useRef(false)
  const attemptedPrice = useRef<number|null>(null)
  async function reviewCorrection() {
    setBusy(true);setError('')
    try {
      const action = draft.kind === 'sale' ? 'Sell' : 'Add'
      const terms = entry.preview?.explicitPrice
      const suffix = terms ? ' for '+(terms.amountPaise/100).toFixed(2)+' rupees '+(terms.basis==='unit'?'each':'total') : ''
      const result = await interpretCommand([action,draft.quantity,draft.productId].join(' ')+suffix,language)
      if (!result.preview || !result.requiresConfirmation) {setError(result.message);return}
      setDraft({...draft,preview:result.preview})
      setKey(crypto.randomUUID());attemptedPrice.current=null;setEditing(false)
    } catch { setError(t('Could not review correction. Retry.', 'সংশোধন যাচাই করা যায়নি। আবার চেষ্টা করুন।')) }
    finally { setBusy(false) }
  }
  async function submit() {
    if (locked.current) return
    speech.cancel();speech.silence()
    locked.current = true
    setBusy(true)
    setError('')
    attemptedPrice.current ??= draft.preview?.unitPricePaise ?? p.pricePaise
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
  const quote = draft.preview
  const total = quote?.totalPaise ?? (draft.kind==='sale' ? draft.quantity*p.pricePaise : null)
  const basis = quote?.priceBasis ?? (draft.kind==='sale'?'catalog':'none')
  const basisText = {catalog:t('Catalog unit price','তালিকার একক দাম'),unit:t('Specified unit amount','প্রতিটির নির্দিষ্ট দাম'),
    total:t('Specified total','নির্দিষ্ট মোট দাম'),none:t('No purchase cost supplied','ক্রয়মূল্য দেওয়া হয়নি')}[basis]
  const summary = [draft.kind==='sale'?t('Sale','বিক্রি'):t('Restock','স্টক যোগ'),String(draft.quantity),t(p.en,p.bn),
    basisText,quote?.explicitPrice?'₹'+(quote.explicitPrice.amountPaise/100).toFixed(2):'',
    total===null?'':t('Total','মোট')+' ₹'+(total/100).toFixed(2)].join(' ')
  const canVoice = valid && !short && !editing && !busy && !uncertain && !error
  const {cancel:cancelRecording,silence} = speech
  useLayoutEffect(()=>{
    cancelRecording()
    return cancelRecording
  },[key,summary,canVoice,language,cancelRecording])
  const spoken = useRef('')
  useEffect(()=>{
    if (!editing && !busy && speech.voiceAvailable && spoken.current!==key+summary) {
      spoken.current=key+summary
      speech.speak(summary)
    }
  },[key,summary,editing,busy,speech])
  function correct() {
    cancelRecording();silence();setDraft({...draft,preview:undefined});setEditing(true);setError('')
  }
  function voiceDecision(text:string) {
    if (!canVoice || locked.current) return
    const value=text.normalize('NFC').trim().toLowerCase().replace(/[,，]/g,' ').replace(/[.!।]+$/,'').replace(/\s+/g,' ').trim()
    if (['confirm','yes confirm','হ্যাঁ','নিশ্চিত করুন'].includes(value)) void submit()
    else if (['cancel','বাতিল করুন'].includes(value)) close()
    else if (['correct','সংশোধন করুন'].includes(value)) correct()
    else setVoiceHint(t('Unclear response. Press Voice decision and try again.','স্পষ্ট নয়। আবার ভয়েস সিদ্ধান্ত চাপুন।'))
  }
  const [voiceHint,setVoiceHint]=useState('')
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}} aria-labelledby="confirm-title"><small className="overline">{t('TRANSACTION REVIEW','লেনদেন যাচাই')}</small>
    <h2 id="confirm-title">{draft.kind==='sale'?t('Review sale','বিক্রি যাচাই করুন'):t('Review stock entry','স্টক যাচাই করুন')}</h2>
    {editing ? <><label>{t('Plant','গাছ')}<select disabled={busy || uncertain} value={p.id} onChange={e=>setDraft({...draft, productId:e.target.value})}>{products.map(x=><option key={x.id} value={x.id}>{t(x.en,x.bn)}</option>)}</select></label>
    <label>{t('Quantity','পরিমাণ')}<input disabled={busy || uncertain} type="number" min="1" max="9999" value={draft.quantity || ''} onChange={e=>setDraft({...draft,quantity:Number(e.target.value)})}/></label></> :
    <p>{t(p.en,p.bn)} × {draft.quantity}</p>}
    {draft.kind==='sale' && !editing && <p>{t('Sale total','মোট বিক্রি')} · ₹{valid ? ((draft.preview?.totalPaise ?? draft.quantity*(attemptedPrice.current ?? p.pricePaise))/100).toFixed(2) : '—'}</p>}
    {!editing && <p>{basisText}{basis==='unit' || basis==='catalog' ? ' · ₹'+((quote?.unitPricePaise ?? p.pricePaise)/100).toFixed(2) : ''}</p>}
    {draft.kind==='stock' && !editing && total!==null && <p>{t('Purchase cost','মোট ক্রয়মূল্য')} · ₹{(total/100).toFixed(2)}</p>}
    <p>{t('Available stock','বর্তমান স্টক')} · {p.stock}</p>
    {error && <p role="alert">{error}</p>}
    {short && !uncertain && <p role="alert">{t('Insufficient stock. Correct the quantity before confirming.','স্টক কম। পরিমাণ সংশোধন করুন।')}</p>}
    <div className="actions"><button className="primary" disabled={busy || !valid || (short && !uncertain)} onClick={editing ? reviewCorrection : submit}>{editing ? t('Review correction','সংশোধন যাচাই') : busy?t('Saving…','সংরক্ষণ হচ্ছে…'):uncertain?t('Retry','আবার চেষ্টা'):t('Confirm','নিশ্চিত করুন')}</button>
    {!editing && !uncertain && <button disabled={busy} onClick={correct}>{t('Correct','সংশোধন')}</button>}<button disabled={busy} onClick={close}>{t('Cancel','বাতিল')}</button></div>
    {!editing && <p>{t('Press Voice decision, then say Confirm, Cancel or Correct.','ভয়েস সিদ্ধান্ত চেপে বলুন নিশ্চিত করুন, বাতিল করুন বা সংশোধন করুন।')}</p>}
    <button className="textBtn" disabled={!canVoice || !speech.supported || speech.active || speech.blocked} onClick={()=>{setVoiceHint('');speech.start(voiceDecision)}}>{t('Voice decision','ভয়েস সিদ্ধান্ত')}</button>
    {voiceHint && <p role="status">{voiceHint}</p>}
    <SpeechControls speech={speech} t={t} status={busy?t('Processing','যাচাই হচ্ছে'):t('Awaiting confirmation','নিশ্চিতকরণের অপেক্ষা')}/>
  </dialog>
}
