import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
// Run with a local Vite server on port 4184 and Chrome installed.
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:360,height:760},hasTouch:true})
p.setDefaultTimeout(4500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const profile={id:'test',display_name:'Student with a very long display name'}
await p.route('**/auth/v1/**',r=>r.fulfill({json:r.request().url().includes('settings')?{external:{google:false}}:{user:profile,access_token:'mock',refresh_token:'mock',token_type:'bearer',expires_in:3600}}))
await p.route('**/rest/v1/**',r=>r.fulfill({json:({profiles:[profile],user_roles:{role:'member'},preferences:null,tasks:[{owner_id:'test',created_by:'test',id:'a',title:'Review Trade Finance and International Marketing',subject:'Master',status:'todo',due_at:new Date().toISOString(),difficulty:'easy'}]})[new URL(r.request().url()).pathname.split('/').pop()]??[]}))
await p.goto('http://127.0.0.1:4184/')
await p.fill('#auth-email','student@example.invalid')
await p.fill('#auth-pass','example-pass')
await p.click('#auth-form button[type=submit]')
await p.waitForSelector('#page-slot h1')
const tap=s=>p.tap(s)
const report=async()=>{
 const overflow=await p.evaluate(()=>['.main-area','.topbar','#page-slot'].filter(selector=>{
   const el=document.querySelector(selector)
   return el.scrollWidth>el.clientWidth+1
 }))
 assert.deepEqual(overflow,[])
}
const open='#btn-mobile-menu',close='#btn-collapse-sidebar'
const hidden=async()=>assert.equal(await p.isVisible('#sidebar'),false)
const same=await p.locator('#page-slot').elementHandle()
for(const w of [320,360,390,768,820,1440]){
 await p.setViewportSize({width:w,height:760})
 if(w<=768){
 await tap(open);await tap(close);await hidden()
 await tap(open);await p.keyboard.press('Escape');await hidden()
 await tap(open);await p.touchscreen.tap(w-4,280);await hidden()
 }else{
 await tap(close);await hidden();await tap(open);await p.waitForSelector('#sidebar')
 }
 assert.ok(await same.evaluate(e=>e.isConnected && e.childElementCount>0))
 await report()
}
await tap(close)
await p.setViewportSize({width:360,height:740})
await tap(open);await p.waitForSelector('.nav-label')
await tap('#btn-theme-toggle');await tap(close)
await tap('#btn-quick-add');await p.waitForSelector('#close-task-modal');await tap('#close-task-modal')
for(const page of ['tasks','focus','calendar','analytics','kanban','challenges','profile','leaderboard','achievements','study-rooms','community','dashboard']){
 await tap(open);await tap('#sidebar [data-nav="'+page+'"]');await hidden();await p.waitForSelector('#page-slot > *')
 await report()

}
await tap(open);await p.selectOption('#topbar-lang','ar');await hidden()
await tap(open);await tap(close);await hidden();await report()

assert.deepEqual(errors,[])
console.log('Navigation checks passed')
}finally{await b.close()}
