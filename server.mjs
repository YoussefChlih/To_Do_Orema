import {createServer} from 'node:http'
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs'
import {randomUUID as uuid,scryptSync} from 'node:crypto'
const file=process.env.DB||'local.json',db=existsSync(file)?JSON.parse(readFileSync(file)):{users:[],tasks:[],chat:[]},sessions=new Map()
const {users,tasks,chat}=db
createServer(async(q,r)=>{
r.setHeader('Cache-Control','no-store')
function send(x){r.setHeader('Content-Type','application/json');r.end(JSON.stringify(x))}
try{
if(q.method==='GET'&&q.url==='/'){r.setHeader('Content-Type','text/html;charset=utf-8');return r.end(readFileSync('index.html'))}
if(q.method!=='POST'||q.headers['content-type']!=='application/json'||(q.headers.origin&&q.headers.origin!=='http://'+q.headers.host))throw Error()
let data='';q.setEncoding('utf8');for await(let part of q){data+=part;if(data.length>8000)throw Error()}
const b=JSON.parse(data),str=(k,n=100)=>{let s=b[k].trim();if(!s||s.length>n)throw Error();return s}
const key=q.headers.cookie?.match(/orema=([a-f0-9-]+)/)?.[1]
let me=sessions.get(key)
if(q.url==='/logout'){sessions.delete(key);return send({guest:true})}
if(['/login','/signup'].includes(q.url)){
let email=str('email').toLowerCase()
if(!/^\S+@\S+\.\S+$/.test(email)||str('password',200).length<8)throw Error()
me=users.find(u=>u.email===email)
const hash=id=>scryptSync(b.password,id,64).toString('hex')
if(q.url==='/signup'){
if(me)return send({error:'Email déjà inscrit'})
let id=uuid();me={id,email,name:str('name',30),hash:hash(id)};users.push(me)
}else if(!me||hash(me.id)!==me.hash)return send({error:'Identifiants incorrects'})
let sid=uuid();sessions.set(sid,me);r.setHeader('Set-Cookie','orema='+sid+'; HttpOnly; SameSite=Strict; Path=/')
}
if(!me)return send({guest:true})
let {id,name}=me
if(q.url==='/add'&&[5,15,30,50].includes(+b.xp))tasks.unshift({owner:id,name,id:uuid(),title:str('title'),subject:str('subject'),due:str('due',10),xp:+b.xp,shared:!!b.shared,done:0})
let i=tasks.findIndex(t=>t.id===b.id&&t.owner===id)
if(i>=0&&q.url==='/toggle')tasks[i].done=tasks[i].done?0:Date.now()
if(i>=0&&q.url==='/remove')tasks.splice(i,1)
if(q.url==='/chat')chat.push({name,text:str('text',600),room:str('room'),time:Date.now()})
if(q.url!=='/state'){writeFileSync(file+'.tmp',JSON.stringify(db));renameSync(file+'.tmp',file)}
let monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
send({id,name,tasks:tasks.filter(t=>t.owner===id||t.shared),chat:chat.filter(m=>m.room===b.room).slice(-60),users:users.map(({id,name})=>{
let sum=start=>tasks.reduce((s,t)=>s+(t.owner===id&&t.done>=start?t.xp:0),0)
return {id,name,xp:sum(1),week:sum(+monday)}
})})
}catch{send({error:'Vérifie les champs et la longueur du mot de passe.'})}
}).listen(+process.env.PORT||4173,'127.0.0.1')
