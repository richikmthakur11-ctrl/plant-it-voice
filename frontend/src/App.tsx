import { useEffect, useState } from 'react'
import { loadDemo, lowStockLimit } from './data/demo'
import { applyEntry } from './services/workspace'
import type { Entry, Translate } from './types'
import { Icon, type IconName } from './components/Icon'
import { Assistant } from './components/Assistant'
import { EntryForm } from './components/EntryForm'
import { Confirmation } from './components/Confirmation'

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
  const t: Translate = (en,bn)=>lang==='en'?en:bn
  useEffect(()=>{document.documentElement.lang=lang},[lang])
  const [page,setPage] = useState<Page>('dashboard')
  const [state,setState] = useState(loadDemo)
  const [search,setSearch] = useState('')
  const [pending,setPending] = useState<Entry|null>(null)
  const [notice,setNotice] = useState(false)
  function go(next:Page) {setPage(next);setNotice(false);window.scrollTo(0,0)}
  function review(entry:Entry) {setNotice(false);setPending(entry)}
  const {products,sales} = state
  const now = new Date()
  const today = sales.filter(s=>new Date(s.at).toDateString()===now.toDateString())
  const money = (n:number)=>new Intl.NumberFormat(lang==='en'?'en-IN':'bn-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n)
  const date = (time: number, options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(lang==='en'?'en-IN':'bn-IN',options).format(time)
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
    {notice && <p role="status" className="notice">{t('Demo entry saved for this session.','এই সেশনে ডেমো এন্ট্রি সংরক্ষিত হয়েছে।')}</p>}
    {(dashboard || page==='reports') && <div className="metrics">
      <Metric icon="wallet" tone="mint" label={t("Today’s revenue","আজকের আয়")} value={money(today.reduce((sum,s)=>sum+s.total,0))} detail={t('Recorded sales today','আজকের বিক্রির মোট মূল্য')}/>
      <Metric icon="sprout" tone="sage" label={t('Total inventory','মোট স্টক')} value={String(products.reduce((sum,p)=>sum+p.stock,0))} detail={t('Units across 5 plants','৫ ধরনের গাছের মোট সংখ্যা')}/>
      <Metric icon="sales" tone="blue" label={t('Sales count','বিক্রির সংখ্যা')} value={String(today.length)} detail={t('Transactions today','আজকের লেনদেন')}/>
      <Metric icon="alert" tone="amber" label={t('Low stock','কম স্টক')} value={String(products.filter(p=>p.stock<=lowStockLimit).length)} detail={t('Plants at 5 units or less','৫টি বা কম স্টক আছে')}/>
    </div>}
    {(dashboard || page==='voice') && <Assistant t={t} expanded={!dashboard} products={products} review={review} open={()=>go('voice')}/>}
    <div className={dashboard?'lower':'stack'}>
    {(dashboard || page==='inventory') && <section className="card"><div className="sectionhead"><h2>{t('Plant inventory','গাছের তালিকা')}</h2><span className="count">{t('5 plants','৫ ধরনের গাছ')}</span></div>
      <label className="search"><Icon name="search" size={17}/><input aria-label={t('Search inventory','গাছ খুঁজুন')} placeholder={t('Search plants…','গাছ খুঁজুন…')} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <div className="overflow-x-auto"><table><thead><tr>{[t('Plant','গাছ'),t('Stock','স্টক'),t('Price','দাম'),t('Status','অবস্থা')].map(x=><th key={x}>{x}</th>)}</tr></thead>
      <tbody>{visible.map((p,i)=><tr key={p.id}><td><span className={'plantTile tint'+(i%3)}><Icon name="sprout" size={16}/></span>{t(p.en,p.bn)}</td><td>{p.stock}</td><td>{money(p.price)}</td><td><span className={p.stock<=lowStockLimit?'pill low':'pill'}>{p.stock<=lowStockLimit?t('Low stock','কম স্টক'):t('In stock','মজুত')}</span></td></tr>)}</tbody></table></div>
      {!visible.length && <p className="pad">{t('No matching plants.','কোনো গাছ মেলেনি।')}</p>}</section>}
    {(dashboard || page==='sales' || page==='reports') && <section className="card"><div className="sectionhead"><h2>{page==='reports'?t('Revenue by plant','গাছ অনুযায়ী আয়'):dashboard?t('Recent sales','সাম্প্রতিক বিক্রি'):t('Sales history','বিক্রির ইতিহাস')}</h2>{dashboard && <button className="textBtn" onClick={()=>go('sales')}>{t('View all','সব দেখুন')} ↗</button>}</div>
    {page==='reports'?products.map(p=><div className="saleRow" key={p.id}><b>{t(p.en,p.bn)}</b><strong>{money(today.filter(s=>s.productId===p.id).reduce((sum,s)=>sum+s.total,0))}</strong></div>):
    (dashboard?sales.slice(0,4):sales).map(s=>{
      const p=products.find(p=>p.id===s.productId)!
      return <div className="saleRow" key={s.id}><div><b>{t(p.en,p.bn)}</b><small>{date(s.at,{hour:'numeric',minute:'2-digit'})} · {s.quantity} {t(s.quantity===1?'unit':'units','টি')}</small></div><strong>{money(s.total)}</strong></div>
    })}</section>}</div>
    {(page==='sales'||page==='inventory') && <EntryForm key={page} kind={page==='sales'?'sale':'stock'} products={products} t={t} review={review}/>}
    <footer>{t('Demo workspace · Changes reset on refresh.','ডেমো কর্মক্ষেত্র · রিফ্রেশ করলে পরিবর্তন মুছে যাবে।')}</footer>
    </div></main>
    {pending && <Confirmation entry={pending} products={products} t={t} close={()=>setPending(null)} confirm={entry=>{setState(applyEntry(state,entry));setPending(null);setNotice(true)}}/>}
  </div>
}
