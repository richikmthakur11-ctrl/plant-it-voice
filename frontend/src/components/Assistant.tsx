import { useState } from 'react'
import type { Entry, Product, Translate } from '../types'
import { Icon } from './Icon'

type Props = { t: Translate; products: Product[]; review: (entry: Entry) => void; expanded: boolean; open: () => void }
export function Assistant({t, products, review, expanded, open}: Props) {
  const [command, setCommand] = useState('')
  const [transcript, setTranscript] = useState('')
  const [message, setMessage] = useState('')
  const example = t('Sell 2 Money Plant', 'বিক্রি ২ মানি প্ল্যান্ট')
  function preview() {
    const normalized = command.trim().replace(/[০-৯]/g, n => String('০১২৩৪৫৬৭৮৯'.indexOf(n)))
    const match = /^(sell|add|বিক্রি|যোগ)\s+(\d+)\s+(.+)$/iu.exec(normalized)
    const product = products.find(p => [p.en.toLowerCase(), p.bn].includes(match?.[3].trim().toLowerCase() ?? ''))
    setTranscript(command.trim())
    if (!match || !product || +match[2] < 1 || +match[2] > 9999) {
      setMessage(t('Use Sell or Add, a quantity (1–9999), then a listed plant name.', 'বিক্রি বা যোগ, পরিমাণ (১–৯৯৯৯), তারপর তালিকার গাছের নাম লিখুন।'))
      return
    }
    setMessage('')
    review({kind: /^(sell|বিক্রি)$/i.test(match[1]) ? 'sale' : 'stock', productId: product.id, quantity: +match[2]})
  }
  return <section className="assistant">
    <div className="assistantTop">
      <div className="assistantCopy"><small className="overline"><span className="signal">▥</span> {t('COMMAND CENTER','কমান্ড সেন্টার')}</small>
        <h2>{t('Voice assistant','ভয়েস সহকারী')}</h2>
        <p>{t('Preview a nursery command in English or Bengali.','বাংলা বা ইংরেজিতে নার্সারির কমান্ড দেখে নিন।')}</p>
        {!expanded && <button className="pale" onClick={open}>{t('Open assistant','সহকারী খুলুন')} <Icon name="arrow" size={16}/></button>}
      </div>
      <div className="sound"><div className="wave" aria-hidden="true">{Array.from({length:56},(_,i)=><i key={i} style={{height: (8+Math.abs(Math.sin(i*1.4)*Math.cos(i*.21))*48)+'px'}}/>)}</div>
      <button className="mic" disabled aria-label={t('Microphone unavailable in demo','ডেমোতে মাইক্রোফোন বন্ধ')}><Icon name="voice" size={34}/></button>
      <small>{t('Microphone offline','মাইক্রোফোন বন্ধ')}</small></div>
    </div>
    {expanded && <div className="commandBody"><label htmlFor="command">{t('Typed demo command','ডেমো কমান্ড লিখুন')}</label>
      <div className="inputRow"><input id="command" value={command} onChange={e=>setCommand(e.target.value)} placeholder={example}/><button className="primary" disabled={!command.trim()} onClick={preview}>{t('Review','দেখুন')}</button></div>
      <button className="textBtn" onClick={()=>setCommand(example)}>{t('Use example','উদাহরণ ব্যবহার করুন')} · {example}</button>
      <p>{t('Typed commands use fixed patterns. Speech and AI are unavailable in this demo.','নির্দিষ্ট ছকে কমান্ড লিখুন। এই ডেমোতে ভয়েস ও এআই বন্ধ।')}</p>
      <p><strong>{t('Transcript (typed)','ট্রান্সক্রিপ্ট (লিখিত)')}</strong> · {transcript || t('Awaiting command','কমান্ডের অপেক্ষায়')}</p><p role="status">{message}</p></div>}
  </section>
}
