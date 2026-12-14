import {createClient} from '@supabase/supabase-js'
import {createIcons,BookOpen,ArrowRight,Check,Plus,Trash2,LogOut,Timer,MessagesSquare,Trophy,Target,User,CalendarDays,ListChecks,Users,RefreshCw,Eye,EyeOff} from 'lucide'
const db=createClient(import.meta.env.DEV?location.origin:SUPABASE_URL,PUBLIC_KEY,{auth:{storageKey:'orema-'+new URL(SUPABASE_URL).hostname,flowType:'pkce'}})
const $=s=>document.querySelector(s), root=$('main')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=n=>'<i aria-hidden="true" data-lucide="'+n+'"></i>'
const brand='<div class="brand">'+icon('book-open')+'Orema</div>'
const button=(action,label,css='',value='')=>`<button type="button" data-action="${action}" data-value="${esc(value)}" class="${css}">${label}</button>`
const paint=()=>createIcons({icons:{BookOpen,ArrowRight,Check,Plus,Trash2,LogOut,Timer,MessagesSquare,Trophy,Target,User,CalendarDays,ListChecks,Users,RefreshCw,Eye,EyeOff}})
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
 const email=$('#auth [name=email]')?.value||''
 root.innerHTML=`<div class="auth"><section class="access">${brand}
 <div class="login">
 <h1 tabindex="-1">${signup?'Créer mon compte':'Connexion'}</h1>
 <p>${signup?'Organise tes révisions avec ton groupe.':'Retrouve tes tâches et ton groupe de révision.'}</p>
 <form id="auth">
 ${signup?'<label>Prénom ou pseudo<input name="name" required maxlength="60" autocomplete="nickname"></label>':''}
 <label>Adresse e-mail<input name="email" type="email" autocomplete="email" required placeholder="prenom@universite.ma" value="${esc(email)}"></label>
 <div><label for="password">Mot de passe</label><div class="secret"><input type="password" id="password" name="password" required minlength="8" autocomplete="${signup?'new':'current'}-password" placeholder="${signup?'8 caractères minimum':'Ton mot de passe'}">
 <button type="button" data-action="reveal" aria-label="Afficher le mot de passe">${icon('eye')}</button></div></div>
 <button class="primary">${signup?'Créer mon compte':'Se connecter'} ${icon('arrow-right')}</button></form>
 <div id="oauth" ${google?'':'hidden'}><div class="sep">ou</div><button class="full" data-action="google">Continuer avec Google</button></div>
 <div class="row center">${signup?'Déjà inscrit ?':'Pas encore de compte ?'} ${button('mode',signup?'Se connecter':'Créer un compte','link')}</div></div>
 </section><div class="poster" aria-hidden="true"></div></div>`
 paint()
}
document.onkeydown=e=>{if(e.key==='Escape'&&$('nav.open')){$('.menu').click();$('.menu').focus()}}
const pages={tasks:['list-checks','Révisions'],shared:['users','Groupe'],chat:['messages-square','Discussions'],rank:['trophy','Classement'],challenges:['target','Défis'],focus:['timer','Focus'],profile:['user','Profil']}
const statuses={todo:'À faire',doing:'En cours',waiting:'En attente',done:'Terminée'}
const xp={easy:5,medium:15,hard:30,major:50}
const options=(map,sel)=>Object.entries(map).map(([k,v])=>opt(k,v,sel)).join('')
function list(rows){return rows.map(t=>{
 const own=t.owner_id===me.id,done=t.status==='done',late=!done&&Date.parse(t.due_at)<Date.now()
 return `<div class="item row task ${done?'finished':''}"><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.subject)} · ${date(t.due_at)} à ${new Date(t.due_at).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})} ${late?'<strong> En retard</strong>':''} ${t.priority==='high'?'· Prioritaire':''}</small><small>${own?(t.shared?'Partagée':'Privée'):names(t.owner_id)} ${t.created_by!==t.owner_id?'· Assignée':''}</small>${t.description?'<p>'+esc(t.description)+'</p>':''}</div><span class="pill">${xp[t.difficulty]} XP</span>
 ${own?`<select style="width:auto" aria-label="Statut de ${esc(t.title)}" data-id="${t.id}">${options(statuses,t.status)}</select>${!done&&t.created_by===me.id?button('remove',icon('trash-2')+' Supprimer','link',t.id):''}`:statuses[t.status]}</div>`
}).join('')||'<p>Aucune tâche dans cette liste.</p>'}
let query='',filter='all',confirmation=''
function filteredList(){
 const matches=tasks.filter(t=>t.owner_id===me.id &&
 (filter==='all'||(filter==='done'?t.status==='done':t.status!=='done'&&(filter==='open'||Date.parse(t.due_at)<Date.now()))) &&
 (t.title+' '+t.subject).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
 if(!matches.length)return '<p class="empty">Aucune tâche ne correspond à ces critères.</p>'+button('clear','Réinitialiser les filtres','link')
 if(view==='list')return list(matches)
 const groups=Object.groupBy(matches,t=>view==='board'?statuses[t.status]:date(t.due_at))
 return Object.entries(groups).map(([key,items])=>'<h3>'+key+'</h3>'+list(items)).join('')
}
function dashboard(){
 const mine=tasks.filter(t=>t.owner_id===me.id),done=mine.filter(t=>t.status==='done').length
 const late=mine.filter(t=>t.status!=='done'&&Date.parse(t.due_at)<Date.now()).length
 return `<div class="row spread title"><h1>Mes révisions</h1>${button('new',icon('plus')+'Nouvelle tâche','primary')}</div>
 <div role="status" class="success">${confirmation}</div><section class="hero"><div><b>${done} sur ${mine.length}</b> tâches terminées
 <progress aria-label="Tâches terminées" value="${done}" max="${mine.length||1}"></progress>
 <div>${late?button('late',late+' en retard','late'):'Aucun retard'}</div></div>
 ${button('page',icon('timer')+'Focus · 25 min','focusGo','focus')}</section>
 <article>${mine.length?`<div class="tools row"><label class="grow">Rechercher<input id="query" type="search" placeholder="Tâche ou module" value="${esc(query)}"></label>
 <label>Filtrer<select id="filter">${options({all:'Toutes',open:'À terminer',late:'En retard',done:'Terminées'},filter)}</select></label>
 <label>Regrouper<select id="view">${options({list:'Par échéance',board:'Par statut',calendar:'Par jour'},view)}</select></label></div>
 <div id="rows">${filteredList()}</div>`:'<div class="empty"><h2>Ta liste est vide</h2><p>Ajoute une première tâche avec son module et une échéance.</p>'+button('new','Ajouter une tâche','primary')+'</div>'}</article>
 <dialog aria-labelledby="addTitle"><div class="row spread"><h2 id="addTitle">Nouvelle tâche</h2>${button('close','Fermer','link')}</div>
<form id="add"><label>Tâche<input autofocus name="title" placeholder="Que veux-tu réviser ?" maxlength="150" required></label><label>Module<input name="subject" placeholder="Ex. Trade Finance" maxlength="80" required></label>
 <label>Échéance<input type="datetime-local" name="due_at" required value="${new Date().toLocaleDateString('sv-SE')}T23:59"></label>
 <label>Difficulté<select name="difficulty">${options({easy:'Facile · 5 XP',medium:'Moyenne · 15 XP',hard:'Difficile · 30 XP',major:'Objectif majeur · 50 XP'},'medium')}</select></label>
 <details><summary>Détails et priorité</summary><label>Notes<textarea name="description" placeholder="Notes"></textarea></label><label>Priorité<select name="priority">${options({low:'Basse',normal:'Normale',high:'Haute'},'normal')}</select></label></details>
 ${role==='member'?'':'<label>Attribuer à<select name="owner_id">'+profiles.map(p=>opt(p.id,p.display_name,me.id)).join('')+'</select></label>'}
 <label class="row"><input type="checkbox" name="shared"> Partager avec le groupe</label><button class="primary">${icon('plus')} Ajouter</button></form></dialog>`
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
 const nav=Object.entries(pages).map(([k,[i,n]])=>button('page',icon(i)+n,page===k?'selected':'',k)).join('')
 root.innerHTML=`<div class="shell"><aside><header class="row spread">${brand}<button type="button" class="menu" data-action="menu" aria-expanded="false" aria-controls="navigation">Menu</button></header>
 <nav id="navigation" aria-label="Navigation principale">${nav}${button('logout',icon('log-out')+'Déconnexion','exit')}</nav></aside>
 <div class="workspace"><div class="row spread account"><b>${names(user)}</b><span class="pill">${all.find(r=>r.member_id===user)?.xp||0} XP</span></div>
 <section id="content" tabindex="-1" aria-label="${pages[page][1]}">${html}</section></div></div>`
 $('nav .selected')?.setAttribute('aria-current','page')
 for(const field of root.querySelectorAll('input,textarea,select')){
   if(field.labels.length||field.hasAttribute('aria-label'))continue
   const text=field.placeholder||({period:'Période',kind:'Type de défi',goal:'Objectif'})[field.id||field.name]
   if(text){const label=document.createElement('label');label.textContent=text;label.className=field.className;field.before(label);label.append(field)}
 }
 confirmation='';paint();tick()
 $('#content').focus({preventScroll:true})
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
 await get(db.from('tasks').insert(b));query='';filter='all';$('dialog').close();confirmation='Tâche ajoutée'
 }
 if(form.id==='message'){await get(db.from('messages').insert({...b,channel:room}));form.reset();return thread()}
 if(form.id==='profile')await get(db.from('profiles').update(b).eq('id',me.id))
 if(form.id==='challenge')await get(db.from('challenges').insert({...b,starts_at:new Date().toISOString(),ends_at:new Date(b.ends_at).toISOString()}))
 if(form.id==='focus')await get(db.from('focus_sessions').insert(b))
 await render()
}
async function action(a,v){
 if(a==='menu'){
  const nav=$('nav');const expanded=nav.classList.toggle('open')
  $('.menu').setAttribute('aria-expanded',expanded);return
 }
 if(a==='reveal'){
  const field=$('#password'),show=field.type==='password',btn=$('[data-action=reveal]')
  field.type=show?'text':'password';btn.innerHTML=icon(show?'eye-off':'eye')
  btn.setAttribute('aria-label',(show?'Masquer':'Afficher')+' le mot de passe');paint();return
 }
 if(a==='new'){ $('.success').textContent='';return $('dialog').showModal() }
 if(a==='close')return $('dialog').close()
 if(a==='clear'||a==='late'){
  query='';filter=a==='late'?'late':'all'
  $('#query').value=query;$('#filter').value=filter;$('#rows').innerHTML=filteredList();paint();$('#filter').focus();return
 }
 if(a==='mode'){mode=mode==='login'?'signup':'login';auth();$('.login h1').focus();return}
 if(a==='google'){
 const {url}=await get(db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',skipBrowserRedirect:true}}))
 const target=new URL(url);location.assign(SUPABASE_URL+target.pathname+target.search);return
}
 if(a==='logout')return get(db.auth.signOut({scope:'local'}))
 if(a==='page'){page=v;window.scrollTo(0,0)}
 if(a==='room')room=v
 if(a==='remove'){if(!confirm('Supprimer cette tâche ?'))return;await get(db.from('tasks').delete().eq('id',v));confirmation='Tâche supprimée'}
 if(a==='join')await get(db.from('participants').insert({challenge_id:v}))
 if(a==='leave')await get(db.from('participants').delete().eq('challenge_id',v).eq('user_id',me.id))
 if(a==='stop')await get(db.from('focus_sessions').update({finished_at:new Date().toISOString()}).eq('id',v))
 await render()
}
document.onsubmit=e=>{e.preventDefault();const b=e.submitter||e.target.querySelector('button:not([type=button])');b.disabled=true;submit(e.target).catch(err=>{const f=e.target;let error=f.querySelector('[role=alert]');if(!error){error=document.createElement('div');error.id='formError';error.setAttribute('role','alert');f.prepend(error);f.setAttribute('aria-describedby',error.id);if(f.id==='auth')$('#password').setAttribute('aria-describedby',error.id)}fail(err);error.textContent=$('#toast').textContent;$('#toast').hidden=true}).finally(()=>b.disabled=false)}
document.onclick=e=>{const b=e.target.closest('[data-action]');if(b)action(b.dataset.action,b.dataset.value).catch(fail)}
document.oninput=e=>{if(e.target.id==='query'){query=e.target.value;$('#rows').innerHTML=filteredList();paint()}}
document.onchange=async e=>{
 const t=e.target;if(t.tagName!=='SELECT')return
 try{
 if(t.id==='view'||t.id==='filter'){if(t.id==='view')view=t.value;else filter=t.value;$('#rows').innerHTML=filteredList();paint();return}
 else if(t.id==='period')period=t.value
 else if(t.dataset.id)await get(db.from('tasks').update({status:t.value}).eq('id',t.dataset.id).select('id').single())
 else return
 }catch(err){fail(err)}
 render().then(()=>{if(t.dataset.id)document.querySelector('[data-id="'+CSS.escape(t.dataset.id)+'"]')?.focus();else if(t.id)document.getElementById(t.id)?.focus()}).catch(fail)
}
fetch((import.meta.env.DEV?location.origin:SUPABASE_URL)+'/auth/v1/settings',{headers:{apikey:PUBLIC_KEY}}).then(r=>r.json()).then(s=>{google=!!s.external?.google;const b=$('[data-action="google"]');if(b&&google)$('#oauth').hidden=false}).catch(()=>{})
db.auth.onAuthStateChange((event,session)=>{
 if(event!=='INITIAL_SESSION'&&me?.id===session?.user?.id)return
 me=session?.user;page='tasks';query='';filter='all';room='general'
 if(!me&&stream){db.removeChannel(stream);stream=null}
 setTimeout(()=>render().catch(e=>{root.innerHTML='<article>Chargement impossible.'+button('page','Réessayer','','tasks')+button('logout','Déconnexion')+'</article>';fail(e)}),0)
})

if(import.meta.env.DEV)setInterval(()=>{if(me&&page==='chat'&&$('#thread'))thread().catch(fail)},5000)
