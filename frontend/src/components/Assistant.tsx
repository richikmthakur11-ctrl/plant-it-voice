import { useEffect, useRef, useState } from 'react'
import type { Entry, Translate } from '../types'
import { interpretCommand } from '../services/workspace'
import { Icon } from './Icon'

type Props = { t: Translate; language: 'en'|'bn'; review: (entry: Entry) => void; expanded: boolean; open: () => void }
export function Assistant({t, language, review, expanded, open}: Props) {
  const [command, setCommand] = useState('')
  const [transcript, setTranscript] = useState('')
  const [message, setMessage] = useState('')
  const example = t('Sell 2 Money Plant', 'বিক্রি ২ মানি প্ল্যান্ট')
  const [loading, setLoading] = useState(false)
  const [priceQuestion, setPriceQuestion] = useState(false)
  const revision = useRef(0)
  useEffect(()=>{
    setMessage('');setPriceQuestion(false);setLoading(false)
    return ()=>{revision.current++}
  },[language,expanded])
  function edit(text: string) {
    revision.current++
    setCommand(text);setMessage('');setPriceQuestion(false);setLoading(false)
  }
  async function preview(text = command) {
    const token = ++revision.current
    setTranscript(text.trim());setMessage('');setPriceQuestion(false);setLoading(true)
    try {
      const result = await interpretCommand(text,language)
      if (token !== revision.current) return
      const draft = result.preview
      if (result.requiresConfirmation && draft) {
        review({kind:result.intent==='RECORD_SALE'?'sale':'stock', productId:draft.productId,
          quantity:draft.quantity, preview:draft})
      } else {
        setMessage(result.message)
        setPriceQuestion(result.missingInformation.includes('priceBasis'))
      }
    } catch {
      if (token === revision.current) setMessage(t('Cannot interpret this command. Check the API and retry.',
        'কমান্ড যাচাই করা যায়নি। সার্ভার দেখে আবার চেষ্টা করুন।'))
    } finally {
      if (token === revision.current) setLoading(false)
    }
  }
  function clarify(basis: string) {
    const revised = command.trim().replace(/[?!।]+$/,'')+' '+basis
    edit(revised)
    void preview(revised)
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
    {expanded && <div className="commandBody"><label htmlFor="command">{t('Typed command','কমান্ড লিখুন')}</label>
      <div className="inputRow"><input id="command" value={command} maxLength={400} onChange={e=>edit(e.target.value)} placeholder={example}/><button className="primary" disabled={!command.trim() || loading} onClick={()=>preview()}>{loading?t('Checking…','যাচাই হচ্ছে…'):t('Review','দেখুন')}</button></div>
      <button className="textBtn" onClick={()=>edit(example)}>{t('Use example','উদাহরণ ব্যবহার করুন')} · {example}</button>
      <p>{t('Typed commands use fixed patterns. Speech and AI are unavailable in this demo.','নির্দিষ্ট ছকে কমান্ড লিখুন। এই ডেমোতে ভয়েস ও এআই বন্ধ।')}</p>
      <p><strong>{t('Transcript (typed)','ট্রান্সক্রিপ্ট (লিখিত)')}</strong> · {transcript || t('Awaiting command','কমান্ডের অপেক্ষায়')}</p><p role="status">{message}</p>
      {priceQuestion && <div className="actions"><button onClick={()=>clarify('each')}>{t('Unit price','প্রতিটির দাম')}</button><button onClick={()=>clarify('total')}>{t('Total price','মোট দাম')}</button></div>}</div>}
  </section>
}
