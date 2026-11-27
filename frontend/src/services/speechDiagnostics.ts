// Console-only diagnostics. Never pass transcripts, device IDs, audio or whole browser events.
export function speechLog(event:string, fields:Record<string,string|number|boolean> = {}) {
  console.info('[Plant IT Voice speech]',event,fields)
}

export function safeMessage(message?:string) {
  if (!message) return ''
  if (/(https?:|wss?:|www\.|@|bearer|basic\s+|authorization|credential|password|token|api.?key|secret|\b(?:key|sig|user|pass)\s*[:=]|[A-Za-z0-9_+/=-]{32,})/i.test(message))
    return '[sensitive detail omitted]'
  return message.replace(/[\r\n\t]/g,' ').slice(0,200)
}

export type MicCheck = 'idle'|'checking'|'passed'|'permission'|'missing'|'busy'|'unavailable'|'failed'

export async function probeMicrophone(): Promise<MicCheck> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return 'unavailable'
  let stream:MediaStream|undefined
  try {
    stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
    const tracks=stream.getAudioTracks()
    const live=tracks.some(track=>track.readyState==='live')
    speechLog('capture-check',{tracks:tracks.length,live})
    return live?'passed':'failed'
  } catch (error) {
    const code=error instanceof DOMException?error.name:'UnknownError'
    speechLog('capture-error',{code})
    if (code==='NotAllowedError' || code==='SecurityError') return 'permission'
    if (code==='NotFoundError') return 'missing'
    if (code==='NotReadableError' || code==='AbortError') return 'busy'
    return 'failed'
  } finally {
    if (stream) {
      const tracks=stream.getTracks()
      tracks.forEach(track=>track.stop())
      speechLog('capture-release',{tracks:tracks.length,ended:tracks.every(track=>track.readyState==='ended')})
    }
  }
}

export async function browserFamily() {
  const nav=navigator as Navigator & {brave?:{isBrave?:()=>Promise<boolean>}}
  try { if (await nav.brave?.isBrave?.()) return 'Brave' } catch { /* A browser may hide its brand. */ }
  return /Edg\//.test(nav.userAgent)?'Edge':/Firefox\//.test(nav.userAgent)?'Firefox':
    /Chrome\//.test(nav.userAgent)?'Chromium':/Safari\//.test(nav.userAgent)?'Safari':'Other'
}
