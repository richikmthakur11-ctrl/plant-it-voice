import type { Speech } from '../services/useSpeech'
import type { Translate } from '../types'

export function SpeechControls({speech:s,t,status}:{speech:Speech;t:Translate;status?:string}) {
  const phase = {ready:t('Ready','প্রস্তুত'),starting:t('Starting microphone…','মাইক্রোফোন চালু হচ্ছে…'),
    listening:t('Listening','শুনছি'),processing:t('Processing','যাচাই হচ্ছে'),error:t('Error','সমস্যা')}
  const capture = {
    idle:'', checking:t('Checking microphone access…','মাইক্রোফোন পরীক্ষা হচ্ছে…'),
    passed:t('Microphone access passed. The browser opened the input and released all tracks.','মাইক্রোফোন চালু করা গেছে। সব অডিও ট্র্যাক বন্ধ হয়েছে।'),
    permission:t('Microphone access denied. Check the site permission and Windows microphone privacy settings.','মাইক্রোফোনের অনুমতি নেই। সাইট ও Windows-এর অনুমতি দেখুন।'),
    missing:t('No audio input device found. Connect or select a microphone.','কোনো মাইক্রোফোন পাওয়া যায়নি। ডিভাইস সংযোগ করুন।'),
    busy:t('Audio input could not start. Check the selected device or close an app using it.','অডিও ইনপুট চালু হয়নি। ডিভাইস বা অন্য অ্যাপ পরীক্ষা করুন।'),
    unavailable:t('Capture check unavailable. Open the app on localhost or HTTPS.','মাইক্রোফোন পরীক্ষা সম্ভব নয়। localhost বা HTTPS ব্যবহার করুন।'),
    failed:t('A live audio track could not be opened. Check your input device.','অডিও ট্র্যাক চালু হয়নি। ইনপুট ডিভাইস পরীক্ষা করুন।')
  }
  return <div className="commandBody" aria-label={t('Speech controls','কথার নিয়ন্ত্রণ')}>
    <p role="status">{s.speaking?t('Speaking','বলছি'):s.active || s.phase==='error'?phase[s.phase]:status??(s.checkingSupport?t('Checking speech support…','স্পিচ সুবিধা পরীক্ষা হচ্ছে…'):!s.supported?t('Voice input unavailable','ভয়েস ইনপুট নেই'):phase[s.phase])} {s.partial}</p>
    {s.problem && <p role="alert">{s.problem}</p>}
    {s.braveUnavailable && <p>{t('Brave has no verified installed recognizer for the selected language. Open this URL in Edge or Chrome, or dictate with Wispr Flow into the command box and press Review.',
      'এই ভাষার জন্য Brave-এ প্রস্তুত স্পিচ মডেল পাওয়া যায়নি। Edge বা Chrome-এ খুলুন, অথবা Wispr Flow দিয়ে কমান্ড ঘরে লিখে দেখুন চাপুন।')}</p>}
    {!s.checkingSupport && !s.braveUnavailable && !s.supported && <p>{t('Speech input unavailable here. Type or use the buttons.','এখানে ভয়েস ইনপুট নেই। লিখুন বা বোতাম ব্যবহার করুন।')}</p>}
    <button className="textBtn" disabled={s.active || s.micCheck==='checking' || s.blocked} onClick={s.checkMicrophone}>{t('Check microphone','মাইক্রোফোন পরীক্ষা')}</button>
    <p role="status">{capture[s.micCheck]}</p>
    {!s.voiceAvailable && <p>{t('No matching English voice available. Read the text below.','বাংলা কণ্ঠ পাওয়া যায়নি। পর্দায় উত্তর পড়ুন।')}</p>}
    <div className="actions">{s.active && <><button onClick={s.stop}>{t('Stop recording','রেকর্ডিং শেষ')}</button><button onClick={s.cancel}>{t('Discard recording','রেকর্ডিং বাতিল')}</button></>}
      <button aria-pressed={s.muted} onClick={s.toggleMute}>{s.muted?t('Unmute','শব্দ চালু'):t('Mute','নিঃশব্দ')}</button>
      <button onClick={s.silence}>{t('Stop speaking','বলা বন্ধ করুন')}</button></div>
  </div>
}
