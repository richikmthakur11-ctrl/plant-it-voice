import { useEffect, useRef, useState } from 'react'
import type { Entry, Translate } from '../types'
import { interpretCommand } from '../services/workspace'
import { Icon } from './Icon'

import type { Speech } from '../services/useSpeech'
import { SpeechControls } from './SpeechControls'

type Props = { speech:Speech; t: Translate; language: 'en'|'bn'; review: (entry: Entry) => void; expanded: boolean; open: () => void }
export function Assistant({speech,t, language, review, expanded, open}: Props) {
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
    speech.cancel();speech.silence();revision.current++
    setCommand(text);setMessage('');setPriceQuestion(false);setLoading(false)
  }
  async function preview(text = command) {
    speech.cancel();speech.silence()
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
        setMessage(result.message);speech.speak(result.message)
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
      <button className="mic" data-state={speech.speaking?'speaking':speech.phase} disabled={expanded && (!speech.supported || speech.active || speech.blocked || loading)}
        aria-label={t('Start microphone','মাইক্রোফোন চালু')} onClick={()=>{
          if(!expanded){open();return}
          revision.current++
          speech.start(text=>{setCommand(text);void preview(text)})
        }}><Icon name="voice" size={34}/></button>
      <small>{speech.active?t('Voice input','ভয়েস ইনপুট'):t('Microphone','মাইক্রোফোন')}</small></div>
    </div>
    {expanded && <div className="commandBody"><label htmlFor="command">{t('Typed command','কমান্ড লিখুন')}</label>
      <div className="inputRow"><input id="command" value={command} maxLength={400} onChange={e=>edit(e.target.value)} placeholder={example}/><button className="primary" disabled={!command.trim() || loading} onClick={()=>preview()}>{loading?t('Checking…','যাচাই হচ্ছে…'):t('Review','দেখুন')}</button></div>
      <button className="textBtn" onClick={()=>edit(example)}>{t('Use example','উদাহরণ ব্যবহার করুন')} · {example}</button>
      <p>{t('Press the microphone and say one command, or type below. Your browser may send audio to its speech service. Review the text before confirming.','মাইক্রোফোন চেপে একটি কমান্ড বলুন অথবা লিখুন। ব্রাউজার অডিও তার স্পিচ পরিষেবায় পাঠাতে পারে। নিশ্চিত করার আগে যাচাই করুন।')}</p>
      <SpeechControls speech={speech} t={t} status={loading?t('Processing','যাচাই হচ্ছে'):undefined}/>
      <p><strong>{t('Final transcript','চূড়ান্ত ট্রান্সক্রিপ্ট')}</strong> · {transcript || t('Awaiting command','কমান্ডের অপেক্ষায়')}</p><p role="status">{message}</p>
      {priceQuestion && <div className="actions"><button onClick={()=>clarify('each')}>{t('Unit price','প্রতিটির দাম')}</button><button onClick={()=>clarify('total')}>{t('Total price','মোট দাম')}</button></div>}</div>}
  </section>
}
