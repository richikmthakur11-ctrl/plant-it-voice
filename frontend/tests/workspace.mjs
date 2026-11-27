// Run from frontend/. This smoke test owns its browser, servers and SQLite file.
import { exerciseSpeech } from './speech.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { createServer as createSocket } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const temp = await mkdtemp(path.join(tmpdir(), 'plant-it-ui-'))
const db = path.join(temp, 'browser.db')
const probe = createSocket()
probe.listen(0,'127.0.0.1')
await once(probe,'listening')
const port = probe.address().port
await new Promise(resolve=>probe.close(resolve))
const api = 'http://127.0.0.1:'+port
const apiServer = spawn(path.resolve('../backend/.venv/Scripts/python.exe'),
  ['-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',String(port),'--log-level','warning'],
  {cwd:'..',env:{...process.env,PLANT_IT_DB:db},stdio:'inherit',windowsHide:true})
let browser, vite
try {
  for(let i=0;i<80;i++) {
    if ((await fetch(api+'/api/health').catch(()=>null))?.ok) break
    await delay(100)
  }
  const snapshot = async()=> (await fetch(api+'/api/dashboard')).json()
  const initial = await snapshot()
  vite = await createServer({server:{host:'127.0.0.1',port:0,proxy:{'/api':api}}})
  await vite.listen()
  browser = await chromium.launch({channel:'msedge',headless:true})
  const page = await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(6000)
  await page.goto(vite.resolvedUrls.local[0])
  await page.getByRole('button',{name:'Open assistant'}).click()
  await page.getByRole('button',{name:'বাংলা',exact:true}).click()
  await page.getByRole('button',{name:/উদাহরণ ব্যবহার/}).click()
  await page.getByRole('button',{name:'দেখুন',exact:true}).click()
  await page.getByRole('button',{name:'সংশোধন',exact:true}).click()
  await page.getByRole('spinbutton').fill('3')
  assert.deepEqual(await snapshot(), initial)
  await page.getByRole('button',{name:'বাতিল',exact:true}).click()
  assert.deepEqual(await snapshot(), initial)
  console.log('PASS: Bengali corrected preview and cancellation leave SQLite untouched')

  await page.getByRole('button',{name:'English',exact:true}).click()
  await page.getByRole('button',{name:'Review',exact:true}).click()
  // Drop only the response after FastAPI has committed the first submission.
  await page.route('**/api/sales',async route=>{
    assert.equal((await route.fetch()).status(),201)
    await route.abort()
  },{times:1})
  await page.getByRole('button',{name:'Confirm',exact:true}).click()
  await page.getByText(/Save status unknown/).waitFor()
  await page.getByRole('button',{name:'Retry',exact:true}).click()
  await page.getByText('Entry saved to the database.').waitFor()
  await page.reload()
  const row = page.getByRole('row').filter({hasText:'Money Plant'})
  await row.getByRole('cell',{name:'44',exact:true}).waitFor()
  const saved = await snapshot()
  assert.equal(saved.sales.length,initial.sales.length+1)
  assert.equal(saved.report.revenuePaise,initial.report.revenuePaise+24000)
  console.log('PASS: lost-response retry records one sale and reload shows persisted stock')

  await page.getByRole('button',{name:'Open assistant'}).click()
  const input = page.locator('#command')
  const review = page.getByRole('button',{name:'Review',exact:true})
  await input.fill('Sold three Snake Plants for 750 rupees')
  await review.click()
  await page.getByText(/mean the total or the unit price/).waitFor()
  await page.getByRole('button',{name:'Total price',exact:true}).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText(/750.00/).waitFor()
  await dialog.getByRole('button',{name:'Correct',exact:true}).click()
  await dialog.getByRole('spinbutton').fill('2')
  assert.equal(await dialog.getByRole('button',{name:'Confirm',exact:true}).count(),0)
  await dialog.getByRole('button',{name:'Review correction'}).click()
  // A specified total stays fixed when correcting the quantity.
  await dialog.getByRole('button',{name:'Confirm',exact:true}).waitFor()
  await dialog.getByText(/750.00/).waitFor()
  await dialog.getByRole('button',{name:'Cancel'}).click()
  assert.deepEqual(await snapshot(),saved)
  console.log('PASS: ambiguous amount clarified, old quote replaced, cancellation preserves records')

  let release
  const gate = new Promise(resolve=>{release=resolve})
  await page.route('**/api/commands/interpret',async route=>{
    const response = await route.fetch()
    await gate
    await route.fulfill({response})
  },{times:1})
  await input.fill('Sell one SP')
  const started = page.waitForRequest('**/api/commands/interpret')
  await review.click()
  await started
  await input.fill('How many Snake Plants are left?')
  const finished = page.waitForResponse('**/api/commands/interpret')
  release()
  await finished
  await review.click()
  await page.getByText('Snake Plant: 32 in stock.').waitFor()
  assert.equal(await dialog.count(),0)
  await input.fill("Today's revenue")
  await review.click()
  await page.getByText("Today's revenue: ₹2400.00").waitFor()
  assert.deepEqual(await snapshot(),saved)
  console.log('PASS: editing invalidates pending interpretation and both read queries are read-only')

  await page.route('**/api/dashboard',r=>r.abort())
  await page.reload()
  await page.getByRole('alert').filter({hasText:'Cannot reach the backend'}).waitFor()
  assert.equal(await page.getByText('Entry saved to the database.').count(),0)
  assert.deepEqual(await snapshot(),saved)
  console.log('PASS: unavailable API shows a recoverable error')
  console.log('Native Edge feature detection (no capture):',await page.evaluate(()=>({
    standard:!!window.SpeechRecognition,prefixed:!!window.webkitSpeechRecognition,
    synthesis:!!window.speechSynthesis,voices:window.speechSynthesis?.getVoices().map(v=>v.lang)
  })))
  await exerciseSpeech(browser,vite.resolvedUrls.local[0],snapshot)
} finally {
  await browser?.close()
  await vite?.close()
  if (apiServer.exitCode===null && apiServer.signalCode===null) {
    const exited = once(apiServer,'exit')
    apiServer.kill()
    await exited
  }
  await rm(db,{force:true})
  await rmdir(temp)
}
