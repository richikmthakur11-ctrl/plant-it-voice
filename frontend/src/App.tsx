import { useEffect, useRef, useState } from 'react'
import { loadWorkspace, saveEntry } from './services/workspace'
import type { Entry, Translate, Workspace } from './types'
import { Icon, type IconName } from './components/Icon'
import { Assistant } from './components/Assistant'
import { EntryForm } from './components/EntryForm'
import { Confirmation } from './components/Confirmation'

import { useSpeech } from './services/useSpeech'

const pages = [
  ['dashboard','Dashboard','ড্যাশবোর্ড'], ['inventory','Inventory','ইনভেন্টরি'],
  ['voice','Voice','ভয়েস'], ['sales','Sales','বিক্রি'], ['reports','Reports','রিপোর্ট'],
] as const
type Page = typeof pages[number][0]

function Metric({icon, label, value, detail, tone}: {icon: IconName; label: string; value: string; detail: string; tone: string}) {
  return <article className="card metric"><div className="metricHead"><span className={'tile '+tone}><Icon name={icon}/></span><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>
}

export default function App() {
  const [lang,setLang] = useState<'en'|'bn'>('en')
  const speech = useSpeech(lang)
  const t: Translate = (en,bn)=>lang==='en'?en:bn
  useEffect(()=>{document.documentElement.lang=lang},[lang])
  const [page,setPage] = useState<Page>('dashboard')
  const [state,setState] = useState<Workspace|null>(null)
  const [unavailable,setUnavailable] = useState(false)
  const version = useRef(0)
  async function refresh() {
    const token = ++version.current
    setUnavailable(false)
    try {
      const data = await loadWorkspace()
      if (token === version.current) setState(data)
    } catch {
      if (token === version.current) setUnavailable(true)
    }
  }
  useEffect(()=>{
    void refresh()
    window.addEventListener('focus',refresh)
    const timer = window.setInterval(refresh, 60000)
    return ()=>{version.current++;window.removeEventListener('focus',refresh);window.clearInterval(timer)}
  },[])
  const [search,setSearch] = useState('')
  const [pending,setPending] = useState<Entry|null>(null)
  const [notice,setNotice] = useState(false)
  function go(next:Page) {speech.cancel();speech.silence();setPage(next);setNotice(false);window.scrollTo(0,0)}
  function review(entry:Entry) {speech.cancel();setNotice(false);setPending(entry)}
  const {products = [],sales = [], lowStockLimit = 5} = state ?? {}
  const now = new Date()
  const money = (n:number)=>new Intl.NumberFormat(lang==='en'?'en-IN':'bn-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100)
  const date = (time: number, options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(lang==='en'?'en-IN':'bn-IN',{...options,timeZone:'Asia/Kolkata'}).format(time)
  const current = pages.find(p=>p[0]===page)!
  const dashboard = page==='dashboard'
  const visible = products.filter(p=>[p.en,p.bn].some(name=>name.toLowerCase().includes(search.toLowerCase().trim())))
  const title = dashboard?t('Nursery overview','নার্সারির সারাংশ'):t(current[1],current[2])
  return <div className="shell"><aside><header className="brand"><span className="brandMark"><Icon name="sprout" size={28}/></span><div><b>Plant IT Voice</b><small>Speak. Manage. Grow.</small></div></header>
    <div className="navLabel overline">{t('WORKSPACE','কর্মক্ষেত্র')}</div>
    <nav aria-label={t('Main navigation','প্রধান নেভিগেশন')}>{pages.map(([id,en,bn])=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>go(id)}><Icon name={id}/>{t(en,bn)}</button>)}</nav>
    <div className="sideFoot"><Icon name="leaf"/><div>Scaler × Wispr Flow<small>AI Hackathon</small></div></div>
  </aside><main><div className="topbar"><span><Icon name="sprout" size={17}/>{t('Workspace','কর্মক্ষেত্র')} <i>/</i> <b>{t(current[1],current[2])}</b></span>
    <div className="langs" aria-label="Language">{(['en','bn'] as const).map(l=><button key={l} lang={l} aria-pressed={l===lang} onClick={()=>setLang(l)}>{l==='en'?'English':'বাংলা'}</button>)}</div></div>
    <div className="content"><div className="pagehead"><div><small className="demo"><i/>{t('DEMONSTRATION DATA','ডেমো তথ্য')}</small><h1>{title}</h1></div><span className="date"><Icon name="calendar" size={16}/>{date(now.getTime(),{day:'numeric',month:'short',year:'numeric'})}</span></div>
    {unavailable && <div role="alert" className="notice">{t('Cannot reach the backend. Start the API and retry.','সার্ভারে সংযোগ নেই। এপিআই চালু করে আবার চেষ্টা করুন।')} <button className="textBtn" onClick={refresh}>{t('Retry','আবার চেষ্টা')}</button></div>}
    {!state && !unavailable && <p role="status">{t('Loading nursery records…','নার্সারির তথ্য লোড হচ্ছে…')}</p>}
    {state && <>{notice && <p role="status" className="notice">{t('Entry saved to the database.','এন্ট্রি ডেটাবেসে সংরক্ষিত হয়েছে।')}</p>}
    {(dashboard || page==='reports') && <div className="metrics">
      <Metric icon="wallet" tone="mint" label={t("Today’s revenue","আজকের আয়")} value={money(state.report.revenuePaise)} detail={t('Recorded sales today','আজকের বিক্রির মোট মূল্য')}/>
      <Metric icon="sprout" tone="sage" label={t('Total inventory','মোট স্টক')} value={String(state.totalInventory)} detail={t('Units across 5 plants','৫ ধরনের গাছের মোট সংখ্যা')}/>
      <Metric icon="sales" tone="blue" label={t('Sales count','বিক্রির সংখ্যা')} value={String(state.report.saleCount)} detail={t('Transactions today','আজকের লেনদেন')}/>
      <Metric icon="alert" tone="amber" label={t('Low stock','কম স্টক')} value={String(state.lowStockCount)} detail={t('Plants at 5 units or less','৫টি বা কম স্টক আছে')}/>
    </div>}
    {(dashboard || page==='voice') && <Assistant speech={speech} t={t} expanded={!dashboard} language={lang} review={review} open={()=>go('voice')}/>}
    <div className={dashboard?'lower':'stack'}>
    {(dashboard || page==='inventory') && <section className="card"><div className="sectionhead"><h2>{t('Plant inventory','গাছের তালিকা')}</h2><span className="count">{t('5 plants','৫ ধরনের গাছ')}</span></div>
      <label className="search"><Icon name="search" size={17}/><input aria-label={t('Search inventory','গাছ খুঁজুন')} placeholder={t('Search plants…','গাছ খুঁজুন…')} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <div className="overflow-x-auto"><table><thead><tr>{[t('Plant','গাছ'),t('Stock','স্টক'),t('Price','দাম'),t('Status','অবস্থা')].map(x=><th key={x}>{x}</th>)}</tr></thead>
      <tbody>{visible.map((p,i)=><tr key={p.id}><td><span className={'plantTile tint'+(i%3)}><Icon name="sprout" size={16}/></span>{t(p.en,p.bn)}</td><td>{p.stock}</td><td>{money(p.pricePaise)}</td><td><span className={p.stock<=lowStockLimit?'pill low':'pill'}>{p.stock<=lowStockLimit?t('Low stock','কম স্টক'):t('In stock','মজুত')}</span></td></tr>)}</tbody></table></div>
      {!visible.length && <p className="pad">{t('No matching plants.','কোনো গাছ মেলেনি।')}</p>}</section>}
    {(dashboard || page==='sales' || page==='reports') && <section className="card"><div className="sectionhead"><h2>{page==='reports'?t('Revenue by plant','গাছ অনুযায়ী আয়'):dashboard?t('Recent sales','সাম্প্রতিক বিক্রি'):t('Sales history','বিক্রির ইতিহাস')}</h2>{dashboard && <button className="textBtn" onClick={()=>go('sales')}>{t('View all','সব দেখুন')} ↗</button>}</div>
    {page==='reports'?products.map(p=><div className="saleRow" key={p.id}><b>{t(p.en,p.bn)}</b><strong>{money(state.report.byProduct.find(row=>row.productId===p.id)?.revenuePaise ?? 0)}</strong></div>):
    (dashboard?sales.slice(0,4):sales).map(s=>{
      const p=products.find(p=>p.id===s.productId)!
      return <div className="saleRow" key={s.id}><div><b>{t(p.en,p.bn)}</b><small>{date(s.at,{hour:'numeric',minute:'2-digit'})} · {s.quantity} {t(s.quantity===1?'unit':'units','টি')}</small></div><strong>{money(s.totalPaise)}</strong></div>
    })}</section>}</div>
    {(page==='sales'||page==='inventory') && <EntryForm key={page} kind={page==='sales'?'sale':'stock'} products={products} t={t} review={review}/>}
    <footer>{t('Sample nursery · Confirmed entries are saved locally.','নমুনা নার্সারি · নিশ্চিত এন্ট্রি স্থানীয় ডেটাবেসে সংরক্ষিত হয়।')}</footer></>}
    </div></main>
    {speech.speaking && page!=='voice' && !pending && <button className="primary" onClick={speech.silence}>{t('Stop speaking','বলা বন্ধ করুন')}</button>}
    {pending && <Confirmation speech={speech} language={lang} entry={pending} products={products} t={t} close={()=>{speech.cancel();speech.silence();setPending(null)}} confirm={async (entry,key,price)=>{
      const updated = await saveEntry(entry,key,price)
      speech.speak(entry.kind==='sale'?t('Sale saved.','বিক্রি সংরক্ষিত হয়েছে।'):t('Stock added.','স্টক যোগ হয়েছে।'))
      version.current++
      setState(updated);setUnavailable(false);setPending(null);setNotice(true)
    }}/>}
  </div>
}
