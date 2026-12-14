import {createClient} from '@supabase/supabase-js'
import {createIcons,BookOpen,ArrowRight,Check,Plus,Trash2,LogOut,Timer,MessagesSquare,Trophy,Target,User,CalendarDays,ListChecks,Users,RefreshCw} from 'lucide'
const db=createClient(import.meta.env.DEV?location.origin:SUPABASE_URL,PUBLIC_KEY,{auth:{storageKey:'orema-'+new URL(SUPABASE_URL).hostname,flowType:'pkce'}})
const $=s=>document.querySelector(s), root=$('main')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=n=>'<i data-lucide="'+n+'"></i>'
const brand='<div class="brand">'+icon('book-open')+'Orema</div>'
const button=(action,label,css='',value='')=>`<button type="button" data-action="${action}" data-value="${esc(value)}" class="${css}">${label}</button>`
const paint=()=>createIcons({icons:{BookOpen,ArrowRight,Check,Plus,Trash2,LogOut,Timer,MessagesSquare,Trophy,Target,User,CalendarDays,ListChecks,Users,RefreshCw}})
let timeout
function notify(text){clearTimeout(timeout);$('#toast').textContent=text;$('#toast').hidden=false;timeout=setTimeout(()=>$('#toast').hidden=true,6500)}
function fail(e){notify(({'Invalid login credentials':'Email ou mot de passe incorrect.','Email not confirmed':'Confirme ton adresse email avant de te connecter.','Failed to fetch':'Connexion à Supabase impossible. Vérifie le réseau.'})[e.message]||e.message)}
async function get(request){const {data,error}=await request;if(error)throw error;return data}
let mode='login',google=false,me,page='tasks',room='general',period='week',view='list',tasks=[],profiles=[],role='member',stream,version=0
const names=id=>esc(profiles.find(p=>p.id===id)?.display_name||'Étudiant')
const opt=(k,t,sel)=>`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(t)}</option>`
const date=d=>new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'})
function auth(){
 const signup=mode==='signup'
 root.innerHTML=`<div class="auth"><div class="poster">${brand}<div><h1>Ton rythme.<br><span>Ton équipe.</span></h1><p>Planifie tes révisions, partage tes progrès et garde le cap avec ton groupe.</p></div>
 <svg class="art" viewBox="0 0 440 240" aria-hidden="true"><circle cx="221" cy="122" r="117" fill="#20584a"/>
 <g transform="rotate(-9 215 132)"><rect x="70" y="60" width="300" height="170" rx="19" fill="#90be94"/><rect x="70" y="48" width="300" height="170" rx="19" fill="#fdf9e9"/>
 <path d="M97 88h190M97 136h227M97 184h156" stroke="#cbdbcb" stroke-width="12" stroke-linecap="round"/>
 <path d="M97 88h102M97 136h161M97 184h55" stroke="#1a6957" stroke-width="12" stroke-linecap="round"/></g>
 <circle cx="346" cy="58" r="47" fill="#c3fa99"/><path d="M324 59l15 15 30-35" stroke="#103f37" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M53 16Q56 59 95 60Q56 63 53 105Q49 64 11 60Q50 57 53 16" fill="#ffaf76"/><circle cx="395" cy="183" r="12" fill="#ffaf76"/></svg></div>
 <div class="login"><h1>${signup?'Créer un compte':'Connexion'}</h1><p>${signup?'Rejoins ton groupe de révision.':'Retrouve ton espace de révision.'}</p>
 <form id="auth">${signup?'<label>Prénom ou pseudo<input name="name" required maxlength="60" autocomplete="nickname"></label>':''}
 <label>Adresse email<input name="email" type="email" autocomplete="email" required placeholder="toi@universite.ma"></label>
 <label>Mot de passe<input type="password" name="password" required minlength="8" autocomplete="${signup?'new':'current'}-password" placeholder="8 caractères minimum"></label>
 <button class="primary">${signup?'Créer mon compte':'Se connecter'} ${icon('arrow-right')}</button></form>
 <div class="sep">ou</div><button class="full" data-action="google" ${google?'':'disabled'}>Continuer avec Google</button>
 ${google?'':'<small class="center">Google est indisponible pour le moment.</small>'}
 <div class="row center">${signup?'Déjà inscrit ?':'Nouveau sur Orema ?'} ${button('mode',signup?'Se connecter':'Créer un compte','link')}</div></div></div>`
 paint()
}
const pages={tasks:['list-checks','Révisions'],shared:['users','Groupe'],chat:['messages-square','Discussions'],rank:['trophy','Classement'],challenges:['target','Défis'],focus:['timer','Focus'],profile:['user','Profil']}
const statuses={todo:'À faire',doing:'En cours',waiting:'En attente',done:'Terminée'}
const xp={easy:5,medium:15,hard:30,major:50}
const options=(map,sel)=>Object.entries(map).map(([k,v])=>opt(k,v,sel)).join('')
function list(rows){return rows.map(t=>{
 const own=t.owner_id===me.id,done=t.status==='done',late=!done&&Date.parse(t.due_at)<Date.now()
 return `<div class="item row"><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.subject)} · ${date(t.due_at)} ${late?'· En retard':''}</small><small>${own?(t.shared?'Partagée':'Privée'):names(t.owner_id)} ${t.created_by!==t.owner_id?'· Assignée':''}</small>${t.description?'<p>'+esc(t.description)+'</p>':''}</div><span class="pill">${xp[t.difficulty]} XP</span>
 ${own?`<select style="width:auto" aria-label="Statut" data-id="${t.id}">${options(statuses,t.status)}</select>${!done&&t.created_by===me.id?button('remove',icon('trash-2')+' Supprimer','link',t.id):''}`:statuses[t.status]}</div>`
}).join('')||'<p>Aucune tâche dans cette liste.</p>'}
function dashboard(){
 const mine=tasks.filter(t=>t.owner_id===me.id),done=mine.filter(t=>t.status==='done').length
 return `<section class="hero"><small>MON ESPACE</small><h1>Bonjour, ${names(me.id)}</h1>${done} / ${mine.length} tâches terminées<br><progress value="${done}" max="${mine.length||1}"></progress></section>
 <div class="grid"><article><div class="row spread"><h2>Mes tâches</h2><select id="view" style="width:auto">${options({list:'Par échéance',board:'Par statut',calendar:'Par jour'},view)}</select></div>
 ${view==='list'?list(mine):[...new Set(mine.map(t=>view==='board'?statuses[t.status]:date(t.due_at)))].map(k=>'<h3>'+k+'</h3>'+list(mine.filter(t=>(view==='board'?statuses[t.status]:date(t.due_at))===k))).join('')||'Aucune tâche'}</article>
 <article><h2>Nouvelle tâche</h2><form id="add"><input name="title" placeholder="Que veux-tu réviser ?" maxlength="150" required><input name="subject" placeholder="Module" maxlength="80" required>
 <label>Échéance<input type="datetime-local" name="due_at" required value="${new Date().toLocaleDateString('sv-SE')}T23:59"></label>
 <label>Difficulté<select name="difficulty">${options({easy:'Facile · 5 XP',medium:'Moyenne · 15 XP',hard:'Difficile · 30 XP',major:'Objectif majeur · 50 XP'},'medium')}</select></label>
 <details><summary>Détails et priorité</summary><textarea name="description" placeholder="Notes"></textarea><select name="priority">${options({low:'Basse',normal:'Normale',high:'Haute'},'normal')}</select></details>
 ${role==='member'?'':'<label>Attribuer à<select name="owner_id">'+profiles.map(p=>opt(p.id,p.display_name,me.id)).join('')+'</select></label>'}
 <label class="row"><input type="checkbox" name="shared"> Partager avec le groupe</label><button class="primary">${icon('plus')} Ajouter</button></form></article></div>`
}

async function thread(){
 const active=room
 const messages=await get(db.from('messages').select('*').eq('channel',active).order('created_at',{ascending:false}).limit(80))
 const box=$('#thread');if(!box||room!==active)return
 box.innerHTML=messages.reverse().map(m=>`<div class="item"><b>${names(m.sender)}</b> · ${new Date(m.created_at).toLocaleTimeString('fr-FR')}<div>${esc(m.body)}</div></div>`).join('')||'Aucun message pour le moment.'
 box.scrollTop=box.scrollHeight
}
async function render(){
 const id=++version
 if(!me)return auth()
 if(stream){db.removeChannel(stream);stream=null}
 const user=me.id
 const [people,roles,all]=await Promise.all([get(db.from('profiles').select('id,display_name,bio')),get(db.from('user_roles').select('role').eq('user_id',user).single()),get(db.rpc('orema_leaderboard',{period_name:'all'}))])
 if(id!==version)return
 profiles=people;role=roles.role
 let html=''
 if(['tasks','shared'].includes(page)){
 tasks=await get(db.from('tasks').select('*').order('due_at'))
 html=page==='tasks'?dashboard():'<article><h2>Tâches partagées</h2>'+list(tasks.filter(t=>t.shared))+'</article>'
 }else if(page==='chat'){
 const channels=await get(db.from('channels').select('*').order('slug'))
 html=`<article><h2>Discussions</h2><div class="row">${channels.map(c=>button('room','# '+esc(c.label),room===c.slug?'selected':'',c.slug)).join('')}</div><div id="thread"></div>${room==='announcements'&&role==='member'?'Publications réservées aux administrateurs':'<form id="message" class="row"><input class="grow" name="body" placeholder="Ton message" maxlength="3000" required><button class="primary">Envoyer</button></form>'}</article>`
 }else if(page==='rank'){
 const rows=period==='all'?all:await get(db.rpc('orema_leaderboard',{period_name:period}))
 html=`<article><h2>Classement par XP</h2><select id="period">${options({day:'Aujourd’hui',week:'Cette semaine',month:'Ce mois',year:'Cette année',all:'Depuis le début'},period)}</select><small>Les classements par période comptent au maximum 300 XP par jour.</small>${rows.map(r=>`<div class="row item"><b>#${r.ranking}</b><div class="grow">${esc(r.display_name)} ${r.member_id===user?'· toi':''}</div><span class="pill">${r.xp} XP</span></div>`).join('')}</article>`
 }else if(page==='challenges'){
 const [rows,members]=await Promise.all(['challenges','participants'].map(t=>get(db.from(t).select('*'))))
 html=`<div class="grid"><article><h2>Défis du groupe</h2>${rows.map(c=>{
 const group=members.filter(p=>p.challenge_id===c.id),joined=group.some(p=>p.user_id===user)
 return `<div class="item"><b>${esc(c.title)}</b><small>${group.length} inscrit(s) · fin le ${date(c.ends_at)}</small><p>${esc(c.goal)}</p>${Date.parse(c.ends_at)>Date.now()?button(joined?'leave':'join',joined?'Quitter':'Participer','',c.id):'Terminé'}</div>`}).join('')||'Lance le premier défi.'}</article>
 <article><h2>Nouveau défi</h2><form id="challenge"><input name="title" placeholder="Titre" required><textarea name="goal" required placeholder="Objectif"></textarea><select name="kind">${options({solo:'Solo',duel:'Duel',group:'Groupe',team:'Équipe',cooperative:'Coopératif',...(role!=='member'?{sprint:'Study Sprint'}:{})},'group')}</select><label>Fin<input type="datetime-local" name="ends_at" required></label><button class="primary">Lancer</button></form></article></div>`
 }else if(page==='focus'){
 const sessions=await get(db.from('focus_sessions').select('*').order('started_at',{ascending:false}))
 const open=sessions.find(s=>!s.finished_at)
 html=`<article><h2>Concentration · 25 min</h2>${open?`<b>${esc(open.subject)}</b><div id="timer" data-start="${Date.parse(open.started_at)}"></div>${button('stop','Terminer la session','primary',open.id)}`:'<form id="focus"><input name="subject" required placeholder="Module"><button class="primary">Démarrer</button></form>'}</article><article><h2>Historique</h2>${sessions.filter(s=>s.finished_at).slice(0,10).map(s=>'<div class="item">'+esc(s.subject)+' · '+Math.round((Date.parse(s.finished_at)-Date.parse(s.started_at))/60000)+' min</div>').join('')}</article>`
 }else{
 const profile=profiles.find(p=>p.id===user),notes=await get(db.from('notifications').select('*').order('created_at',{ascending:false}).limit(20))
 html=`<div class="grid"><article><h2>Mon profil · ${esc(role)}</h2><form id="profile"><label>Pseudo<input name="display_name" value="${names(user)}" maxlength="60" required></label><label>Bio<textarea name="bio" maxlength="500">${esc(profile?.bio)}</textarea></label><button class="primary">Enregistrer</button></form></article><article><h2>Notifications</h2>${notes.map(n=>'<p>'+esc(n.body)+'</p>').join('')||'Aucune notification.'}</article></div>`
 }
 if(id!==version)return
 root.innerHTML=`<div class="shell"><header class="row spread">${brand}<span class="pill">${all.find(r=>r.member_id===user)?.xp||0} XP</span>${button('logout',icon('log-out')+' Déconnexion')}</header><nav>${Object.entries(pages).map(([k,[i,n]])=>button('page',icon(i)+n,page===k?'selected':'',k)).join('')}</nav>${html}</div>`
 paint();tick()
 if(page==='chat'){
 if(!import.meta.env.DEV)stream=db.channel('salon-'+id).on('postgres_changes',{event:'*',schema:'public',table:'messages',filter:'channel=eq.'+room},()=>thread().catch(fail)).subscribe()
 await thread()
 }
}
function tick(){const t=$('#timer');if(!t)return;const n=Math.max(0,1500-Math.floor((Date.now()-Number(t.dataset.start))/1000));t.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
setInterval(tick,1000)
async function submit(form){
 const b=Object.fromEntries(new FormData(form))
 if(form.id==='auth'){
 const result=mode==='signup'?await get(db.auth.signUp({email:b.email,password:b.password,options:{data:{name:b.name},emailRedirectTo:location.origin+'/'}})):await get(db.auth.signInWithPassword(b))
 if(!result.session){mode='login';auth();notify('Vérifie ta boîte mail pour confirmer ton inscription.')}
 return
 }
 if(form.id==='add'){
 b.shared=!!b.shared;b.due_at=new Date(b.due_at).toISOString()
 if(b.owner_id&&b.owner_id!==me.id)b.shared=false
 await get(db.from('tasks').insert(b))
 }
 if(form.id==='message'){await get(db.from('messages').insert({...b,channel:room}));form.reset();return thread()}
 if(form.id==='profile')await get(db.from('profiles').update(b).eq('id',me.id))
 if(form.id==='challenge')await get(db.from('challenges').insert({...b,starts_at:new Date().toISOString(),ends_at:new Date(b.ends_at).toISOString()}))
 if(form.id==='focus')await get(db.from('focus_sessions').insert(b))
 await render()
}
async function action(a,v){
 if(a==='mode'){mode=mode==='login'?'signup':'login';return auth()}
 if(a==='google'){
 const {url}=await get(db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',skipBrowserRedirect:true}}))
 const target=new URL(url);location.assign(SUPABASE_URL+target.pathname+target.search);return
}
 if(a==='logout')return get(db.auth.signOut({scope:'local'}))
 if(a==='page')page=v
 if(a==='room')room=v
 if(a==='remove'&&confirm('Supprimer cette tâche ?'))await get(db.from('tasks').delete().eq('id',v))
 if(a==='join')await get(db.from('participants').insert({challenge_id:v}))
 if(a==='leave')await get(db.from('participants').delete().eq('challenge_id',v).eq('user_id',me.id))
 if(a==='stop')await get(db.from('focus_sessions').update({finished_at:new Date().toISOString()}).eq('id',v))
 await render()
}
document.onsubmit=e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;submit(e.target).catch(fail).finally(()=>b.disabled=false)}
document.onclick=e=>{const b=e.target.closest('[data-action]');if(b)action(b.dataset.action,b.dataset.value).catch(fail)}
document.onchange=async e=>{
 const t=e.target;if(t.tagName!=='SELECT')return
 try{
 if(t.id==='view')view=t.value
 else if(t.id==='period')period=t.value
 else if(t.dataset.id)await get(db.from('tasks').update({status:t.value}).eq('id',t.dataset.id).select('id').single())
 else return
 }catch(err){fail(err)}
 render().catch(fail)
}
fetch((import.meta.env.DEV?location.origin:SUPABASE_URL)+'/auth/v1/settings',{headers:{apikey:PUBLIC_KEY}}).then(r=>r.json()).then(s=>{google=!!s.external?.google;const b=$('[data-action="google"]');if(b&&google){b.disabled=false;b.nextElementSibling?.remove()}}).catch(()=>{})
db.auth.onAuthStateChange((event,session)=>{
 if(event!=='INITIAL_SESSION'&&me?.id===session?.user?.id)return
 me=session?.user;page='tasks'
 if(!me&&stream){db.removeChannel(stream);stream=null}
 setTimeout(()=>render().catch(e=>{root.innerHTML='<article>Chargement impossible.'+button('page','Réessayer','','tasks')+button('logout','Déconnexion')+'</article>';fail(e)}),0)
})

if(import.meta.env.DEV)setInterval(()=>{if(me&&page==='chat'&&$('#thread'))thread().catch(fail)},5000)
