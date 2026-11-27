import { useCallback, useEffect, useRef, useState } from 'react'

import { browserFamily, probeMicrophone, safeMessage, speechLog, type MicCheck } from './speechDiagnostics'

type Result = { isFinal: boolean; 0: { transcript: string } }
type Recognizer = {
  processLocally?: boolean
  onaudiostart: (()=>void)|null; onspeechstart: (()=>void)|null
  lang: string; interimResults: boolean; continuous: boolean
  onresult: ((event: { results: ArrayLike<Result> })=>void)|null
  onerror: ((event: { error: string; message?:string })=>void)|null
  onstart: (()=>void)|null; onend: (()=>void)|null
  start(): void; stop(): void; abort(): void
}
type Constructor = {new():Recognizer; available?:(config:{langs:string[];processLocally:true})=>Promise<string>}
const engine = window as Window & { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor }
const errors: Record<string,[string,string]> = {
  'not-allowed':['Microphone permission denied. Allow microphone access for this site.', 'মাইক্রোফোনের অনুমতি দিন, অথবা লিখুন।'],
  'service-not-allowed':['Speech service blocked. Check browser permissions.', 'ব্রাউজারে স্পিচ পরিষেবার অনুমতি দেখুন।'],
  'audio-capture':['Microphone unavailable. Check your input device.', 'মাইক্রোফোন পাওয়া যায়নি। ডিভাইস দেখুন।'],
  network:['Browser speech service network error. Use Check microphone to test capture separately, or dictate into the command field.', 'ব্রাউজারের স্পিচ পরিষেবায় নেটওয়ার্ক সমস্যা। মাইক্রোফোন আলাদা করে পরীক্ষা করুন অথবা কমান্ড লিখুন।'],
  'no-speech':['No complete speech detected. Try again.', 'সম্পূর্ণ কথা শোনা যায়নি। আবার চেষ্টা করুন।'],
  timeout:['Recording timed out. Try a shorter command.', 'সময় শেষ। ছোট কমান্ড দিয়ে চেষ্টা করুন।'],
  'language-not-supported':['Recognition service does not support this language.', 'এই ভাষায় কথা শনাক্ত করা যাচ্ছে না।'],
}

export function useSpeech(language:'en'|'bn') {
  const bn = language==='bn'
  const locale = bn?'bn-IN':'en-IN'
  const Constructor = engine.SpeechRecognition ?? engine.webkitSpeechRecognition
  const [support,setSupport]=useState({locale:'',browser:'Unknown',mode:'checking'})
  useEffect(()=>{
    let current=true
    async function detect() {
      const browser=await browserFamily()
      let mode=Constructor && isSecureContext?'browser':'unsupported'
      if (browser==='Brave' && mode==='browser') {
        // Brave's Chromium interface can start even without a working service.
        // Use an already-installed pack only. Never call install().
        let available='unavailable'
        if (Constructor?.available && 'processLocally' in Constructor.prototype) {
          let deadline=0
          try {
            available=await Promise.race([
              Constructor.available({langs:[locale],processLocally:true}),
              new Promise<string>(resolve=>{deadline=window.setTimeout(()=>resolve('unknown'),2000)})
            ])
          } catch {available='unknown'} finally {clearTimeout(deadline)}
        }
        mode=available==='available'?'local':'brave-unavailable'
      }
      if (current) {
        setSupport({locale,browser,mode})
        speechLog('configuration',{browser,locale,mode,secure:isSecureContext,
          constructor:engine.SpeechRecognition?'standard':engine.webkitSpeechRecognition?'webkit':'none',
          browserLanguage:navigator.language,online:navigator.onLine})
      }
    }
    void detect()
    return ()=>{current=false}
  },[locale,Constructor])
  const checkingSupport=support.locale!==locale
  const supported=!checkingSupport && (support.mode==='browser'||support.mode==='local')
  const [micCheck,setMicCheck]=useState<MicCheck>('idle')
  const probing=useRef(false)
  const attempt=useRef(0)
  const retiring=useRef<Recognizer|null>(null)
  const [ending,setEnding]=useState(false)
  const drainTimer=useRef(0)
  const synth = window.speechSynthesis
  const [phase,setPhase] = useState<'ready'|'starting'|'listening'|'processing'|'error'>('ready')
  const [partial,setPartial] = useState('')
  const [problem,setProblem] = useState('')
  const [voices,setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [muted,setMuted] = useState(false)
  const [speaking,setSpeaking] = useState(false)
  const utterance = useRef<SpeechSynthesisUtterance|null>(null)
  const [cooling,setCooling] = useState(false)
  const cooldownTimer = useRef(0)
  const quietAfter = useRef(0)
  const cooldown = useCallback(()=>{
    quietAfter.current=Date.now()+350;setCooling(true)
    clearTimeout(cooldownTimer.current)
    cooldownTimer.current=window.setTimeout(()=>setCooling(false),350)
  },[])
  const session = useRef<Recognizer|null>(null)
  const timer = useRef(0)
  const voice = voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase()) ??
    voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===language)

  useEffect(()=>{
    if (!synth) return
    const update = ()=>setVoices(synth.getVoices())
    update(); synth.addEventListener('voiceschanged',update)
    return ()=>synth.removeEventListener('voiceschanged',update)
  },[synth])

  const release = useCallback((rec:Recognizer)=>{
    if(retiring.current!==rec)return
    clearTimeout(drainTimer.current);retiring.current=null;setEnding(false)
  },[])
  const retire = useCallback((rec:Recognizer,abort:boolean)=>{
    retiring.current=rec;setEnding(true)
    // Some implementations omit end after a startup failure. Bound the recovery wait.
    drainTimer.current=window.setTimeout(()=>release(rec),2000)
    if(abort){try{rec.abort()}catch{release(rec)}}
  },[release])
  const cancel = useCallback(()=>{
    const rec = session.current
    session.current=null
    clearTimeout(timer.current)
    if(rec){speechLog('cancel',{attempt:attempt.current});retire(rec,true)}
    setPhase('ready');setPartial('');setProblem('')
  },[retire])
  const silence = useCallback(()=>{
    if (utterance.current || synth?.speaking) cooldown()
    utterance.current=null
    synth?.cancel()
    setSpeaking(false)
  },[synth,cooldown])
  useEffect(()=>()=>{cancel();silence()},[language,cancel,silence])

  const speak = useCallback((text:string)=>{
    if (muted || !voice || !synth || !window.SpeechSynthesisUtterance) return
    cancel();silence()
    const speech = new SpeechSynthesisUtterance(text)
    speech.voice=voice;speech.lang=locale;utterance.current=speech
    const done=()=>{
      if (utterance.current!==speech) return
      utterance.current=null;cooldown();setSpeaking(false)
    }
    speech.onstart=()=>{if(utterance.current===speech)setSpeaking(true)}
    speech.onend=done
    speech.onerror=()=>{if(utterance.current===speech){done();setProblem(bn?'কথা শোনানো যায়নি।':'Speech playback unavailable.')}}
    try { synth.speak(speech) } catch { done();setProblem(bn?'কথা শোনানো যায়নি।':'Speech playback unavailable.') }
  },[muted,voice,synth,locale,cancel,silence,bn,cooldown])

  async function checkMicrophone() {
    if (probing.current || session.current || retiring.current) return
    probing.current=true;setMicCheck('checking')
    try {setMicCheck(await probeMicrophone())} finally {probing.current=false}
  }

  function start(final:(text:string)=>void) {
    if (!Constructor || !supported || session.current || retiring.current || probing.current) return
    if (utterance.current || synth?.speaking || Date.now()<quietAfter.current) {
      setProblem(bn?'কথা শেষ হলে আবার চাপুন।':'Wait for speech to finish, then press again.')
      return
    }
    const id=++attempt.current
    const began=performance.now()
    const log=(event:string,detail:Record<string,string|number|boolean>={})=>
      speechLog(event,{attempt:id,ms:Math.round(performance.now()-began),...detail})
    let rec:Recognizer
    try {rec=new Constructor()} catch(error) {
      log('constructor-error',{message:safeMessage(error instanceof Error?error.message:'')})
      setPhase('error');setProblem(bn?'ব্রাউজার স্পিচ পরিষেবা চালু করতে পারেনি।':'Browser could not initialize speech recognition.')
      return
    }
    session.current=rec;setPartial('');setProblem('');setPhase('starting')
    rec.lang=locale;rec.interimResults=true;rec.continuous=false
    if(support.mode==='local')rec.processLocally=true
    let complete=''
    function fail(code:string,abort=false) {
      if (session.current!==rec) return
      clearTimeout(timer.current);session.current=null;setPartial('');setPhase('error')
      retire(rec,abort)
      setProblem((errors[code]??['Recognition failed. Retry or type.','কথা শনাক্ত হয়নি। আবার চেষ্টা করুন বা লিখুন।'])[bn?1:0])
    }
    function armTimeout(ms:number) {
      clearTimeout(timer.current)
      timer.current=window.setTimeout(()=>{log('application-timeout');fail('timeout',true)},ms)
    }
    rec.onstart=()=>{
      log('start')
      if(session.current===rec){setPhase('listening');armTimeout(20000)}
    }
    rec.onaudiostart=()=>log('audiostart')
    rec.onspeechstart=()=>log('speechstart')
    rec.onresult=event=>{
      if(session.current!==rec) return
      const results = Array.from(event.results)
      log('result',{results:results.length,final:results.filter(r=>r.isFinal).length})
      const text = results.map(r=>r[0].transcript.trim()).join(' ').trim()
      setPartial(text)
      complete=results.every(r=>r.isFinal)?text:''
      if(complete)setPhase('processing')
    }
    rec.onerror=e=>{
      log('error',{code:e.error,message:safeMessage(e.message)})
      fail(e.error)
    }
    rec.onend=()=>{
      log('end',{hasFinal:!!complete});release(rec)
      if(session.current!==rec)return
      if(!complete){fail('no-speech');release(rec);return}
      clearTimeout(timer.current);session.current=null;setPartial('');setPhase('ready')
      final(complete)
    }
    log('start-request',{locale,browser:support.browser,mode:support.mode,interim:true,continuous:false})
    armTimeout(60000) // Permission prompt / service initialization has its own deadline.
    try { rec.start() } catch (error) {
      const code=error instanceof Error?error.name:'UnknownError'
      log('start-exception',{code,message:safeMessage(error instanceof Error?error.message:'')})
      fail(code==='NotAllowedError'?'not-allowed':'unavailable');release(rec)
    }
  }
  return { checkMicrophone,micCheck,checkingSupport,braveUnavailable:support.mode==='brave-unavailable',
    blocked:ending || micCheck==='checking' || speaking || cooling || !!utterance.current, supported, phase, partial, problem, speaking,
    active:['starting','listening','processing'].includes(phase), muted, voiceAvailable:!!voice,
    start, stop:()=>{const rec=session.current;if(rec){
      speechLog('stop-request',{attempt:attempt.current});setPhase('processing')
      try{rec.stop()}catch{cancel()}
    }},cancel,
    speak,silence,toggleMute:()=>{silence();setMuted(!muted)} }
}
export type Speech = ReturnType<typeof useSpeech>
