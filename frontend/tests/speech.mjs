import assert from 'node:assert/strict'

// Only browser speech I/O is replaced. React, FastAPI, SQLite and the proxy are real.
export async function exerciseSpeech(browser,url,snapshot) {
  const page=await browser.newPage()
  const logs=[]
  page.on('console',msg=>{if(msg.text().startsWith('[Plant IT Voice speech]'))logs.push(msg.text())})
  page.setDefaultTimeout(6000)
  await page.addInitScript(()=>{
    window.recordings=[]
    class Recognition {
      start(){window.recordings.push(this);this.onstart?.()}
      stop(){this.onend?.()}
      abort(){this.onend?.()}
      result(text,isFinal=true){this.onresult?.({results:[{0:{transcript:text},isFinal}]})}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true})
    Object.defineProperty(window,'webkitSpeechRecognition',{value:Recognition,configurable:true})
    class Synth extends EventTarget {
      speaking=false
      getVoices(){return [{lang:'en-IN',name:'Test English'}]}
      speak(u){window.spoken.push(u.text);this.speaking=true;u.onstart?.()}
      cancel(){this.speaking=false}
    }
    window.spoken=[]
    Object.defineProperty(window,'speechSynthesis',{value:new Synth()})
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}})
  })
  try {
    await page.goto(url)
    await page.getByRole('button',{name:'Open assistant'}).click()
    const button=(name)=>page.getByRole('button',{name,exact:true})
    const mic=button('Start microphone')
    const rec=(text)=>page.evaluate(text=>{const r=window.recordings.at(-1);r.result(text);r.onend()},text)
    const dialog=page.getByRole('dialog')
    const before=await snapshot()
    for(const [code,pattern] of [['not-allowed',/permission denied/],['audio-capture',/Microphone unavailable/],
      ['network',/network error/],['no-speech',/No complete speech/]]) {
      await mic.click()
      await page.evaluate(code=>{
        const rec=window.recordings.at(-1)
        rec.onaudiostart?.();rec.onspeechstart?.()
        rec.onerror({error:code,message:'https://example.invalid/access?token=PRIVATE-FIXTURE'})
        rec.onend?.()
      },code)
      await page.getByRole('alert').filter({hasText:pattern}).waitFor()
    }
    await mic.click()
    assert.equal(await page.evaluate(()=>window.recordings.at(-1).lang),'en-IN')
    await page.evaluate(()=>window.recordings.at(-1).result('Stock of',false))
    await page.getByRole('status').filter({hasText:'Listening Stock of'}).waitFor()
    await page.evaluate(()=>window.recordings.at(-1).result('Stock of MP'))
    await button('Stop recording').click()
    await page.getByText(/Money Plant: \d+ in stock/).waitFor()
    assert.match(await page.evaluate(()=>window.spoken.at(-1)),/in stock/)
    assert.equal(await mic.isDisabled(),true)
    await button('Stop speaking').click()
    await button('Mute').click()
    for(const event of ['start-request','start','audiostart','speechstart','result','error','end','configuration'])
      assert.ok(logs.some(line=>line.includes('speech] '+event)),event)
    assert.ok(!logs.some(line=>line.includes('PRIVATE-FIXTURE') || line.includes('Stock of MP')))
    console.log('PASS (mock speech): permission, device, network, no speech, interim/final, stop, TTS and feedback lock')

    await button('বাংলা').click()
    const bnMic=button('মাইক্রোফোন চালু')
    await page.getByText(/বাংলা কণ্ঠ পাওয়া যায়নি/).waitFor()
    await bnMic.click()
    assert.equal(await page.evaluate(()=>window.recordings.at(-1).lang),'bn-IN')
    await rec('নিশ্চিত করুন')
    await page.getByRole('status').filter({hasText:'কমান্ড লিখুন'}).waitFor()
    assert.deepEqual(await snapshot(),before)
    await bnMic.click()
    await rec('বিক্রি ২ মানি প্ল্যান্ট')
    await dialog.waitFor()
    assert.deepEqual(await snapshot(),before)
    const decide = async text=>{await button('ভয়েস সিদ্ধান্ত').click();await rec(text)}
    await decide('হয়তো')
    await dialog.getByText(/স্পষ্ট নয়/).waitFor()
    await decide('সংশোধন করুন')
    await dialog.getByRole('spinbutton').waitFor()
    assert.equal(await button('ভয়েস সিদ্ধান্ত').isDisabled(),true)
    await button('সংশোধন যাচাই').click()
    await decide('বাতিল করুন')
    await dialog.waitFor({state:'detached'})
    // Replay the cancelled recognizer's callbacks during a later preview.
    await button('দেখুন').click()
    await dialog.waitFor()
    await rec('হ্যাঁ')
    assert.deepEqual(await snapshot(),before)
    await decide('হ্যাঁ')
    await dialog.waitFor({state:'detached'})
    await rec('হ্যাঁ')
    assert.equal((await snapshot()).sales.length,before.sales.length+1)
    console.log('PASS (mock speech): Bengali input, missing voice fallback, explicit decision, rejection, correction, cancellation and stale/duplicate finals')

    await button('English').click()
    await mic.click()
    await button('Discard recording').click()
    await rec('Sell 3 MP')
    assert.equal(await dialog.count(),0)
    await button('Unmute').click()
    await mic.click()
    await rec('Sell 3 MP for 200 rupees total')
    await dialog.waitFor()
    await page.waitForFunction(()=>window.spoken.at(-1)?.includes('200.00'))
    assert.equal(await button('Voice decision').isDisabled(),true)
    await dialog.getByRole('button',{name:'Stop speaking'}).click()
    await button('Voice decision').click()
    await rec('Yes, confirm.')
    await dialog.waitFor({state:'detached'})
    await page.waitForFunction(()=>window.spoken.at(-1)==='Sale saved.')
    assert.equal((await snapshot()).sales[0].totalPaise,20000)
    await button('Stop speaking').click()
    console.log('PASS (mock speech): English custom-total summary, explicit confirmation and spoken receipt')
    await page.clock.install()
    await page.clock.fastForward(500)
    await mic.click()
    await page.clock.fastForward(21000)
    await page.getByRole('alert').filter({hasText:'timed out'}).waitFor()
    console.log('PASS (mock speech): discarded sessions and microphone timeout')
    await page.addInitScript(()=>{
      Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true})
      Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true})
    })
    await page.reload()
    await page.getByRole('button',{name:'Open assistant'}).click()
    await page.getByText('Speech input unavailable here. Type or use the buttons.').waitFor()
    await page.locator('#command').fill("Today's revenue")
    await button('Review').click()
    await page.getByRole('status').filter({hasText:"Today's revenue:"}).waitFor()
    console.log('PASS (mock speech): unsupported recognition preserves typed workflow')
  } finally {await page.close()}
  await exerciseBraveDiagnostics(browser,url)
}

async function exerciseBraveDiagnostics(browser,url) {
  const page=await browser.newPage()
  try {
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'brave',{value:{isBrave:async()=>true}})
      class Local {
        static available=async({langs})=>langs[0]==='en-IN'?'available':'unavailable'
        start(){window.last= this;window.starts=(window.starts??0)+1}
        abort(){this.onend?.()}
      }
      Local.prototype.processLocally=false
      Object.defineProperty(window,'SpeechRecognition',{value:Local})
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
        if (window.failMic) throw new DOMException('blocked','NotAllowedError')
        window.probeTracks=[1,2].map(()=>({readyState:'live',stop(){this.readyState='ended'}}))
        return {getAudioTracks:()=>window.probeTracks,getTracks:()=>window.probeTracks}
      }})
    })
    await page.goto(url)
    await page.getByRole('button',{name:'Open assistant'}).click()
    await page.getByRole('button',{name:'Check microphone',exact:true}).click()
    await page.getByText(/Microphone access passed/).waitFor()
    assert.ok(await page.evaluate(()=>window.probeTracks.every(t=>t.readyState==='ended')))
    await page.evaluate(()=>{window.failMic=true})
    await page.getByRole('button',{name:'Check microphone',exact:true}).click()
    await page.getByText(/Microphone access denied/).waitFor()
    await page.clock.install()
    const mic=page.getByRole('button',{name:'Start microphone',exact:true})
    await mic.click()
    await page.clock.fastForward(21000)
    await page.getByText('Starting microphone…',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>window.last.processLocally),true)
    await page.evaluate(()=>{window.last.onstart();window.last.onerror({error:'network',message:''})})
    assert.equal(await mic.isDisabled(),true) // native session still draining
    await page.evaluate(()=>window.last.onend())
    await page.getByRole('button',{name:'বাংলা',exact:true}).click()
    await page.getByText(/Brave-এ প্রস্তুত/).waitFor()
    assert.equal(await page.getByRole('button',{name:'মাইক্রোফোন চালু',exact:true}).isDisabled(),true)
    assert.equal(await page.evaluate(()=>window.starts),1)
    console.log('PASS (mock): Brave availability per locale, local-only start, probe release/denial, startup deadline and retry guard')
  } finally {await page.close()}
}
