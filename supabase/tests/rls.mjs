import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const exec=s=>db.exec(s)
const val=async s=>Object.values((await db.query(s)).rows[0])[0]
const deny=async s=>assert.rejects(exec(s),e=>e.code==='42501')
const user=n=>"'00000000-0000-4000-8000-00000000000"+n+"'"
const as=n=>exec("reset role;set role authenticated;set request.jwt.claim.sub="+user(n))
try {
await exec(`create role authenticated;create role anon;create schema auth;grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;`)
await exec(readFileSync('supabase/migrations/001_orema.sql','utf8'))
await exec(`insert into auth.users values (${user(1)},'{"role":"superadmin"}'),(${user(2)},'{}'),(${user(3)},'{}'),(${user(4)},'{}');
update public.user_roles set role='superadmin' where user_id=${user(4)};set role anon`)
await deny('select * from tasks')
await as(4)
await exec(`update user_roles set role='admin' where user_id=${user(3)}`)
await as(1)
await exec("update user_roles set role='superadmin'")
assert.equal(await val('select role from user_roles'),'member')
await deny("insert into xp_events(points) values(50)")
const add=n=>`insert into tasks(title,subject,due_at,owner_id) values('Révision','Marketing',now()+interval '1 day',${user(n)})`
await deny(add(2))
await exec(add(1))
await exec("update tasks set status='done';update tasks set status='done'")
assert.equal(Number(await val("select max(xp) from orema_leaderboard()")),15)
await exec("update tasks set status='todo'")
assert.equal(Number(await val("select count(*) from xp_events")),0)
await deny("insert into messages(channel,body) values('announcements','A')")
await exec(`insert into messages(recipient,body) values(${user(2)},'secret')`)
await as(2)
assert.equal(await val('select body from messages'),'secret')
assert.equal(Number(await val('select count(*) from tasks')),0)
await as(3)
assert.equal(Number(await val('select count(*) from messages')),0)
assert.equal(Number(await val('select count(*) from tasks')),0)
await exec(add(2))
await as(2)
assert.equal(Number(await val('select count(*) from notifications')),1)
await exec("update tasks set status='done'")
assert.equal(Number(await val("select max(xp) from orema_leaderboard('all')")),15)
await as(1)
assert.equal(Number(await val("select xp from orema_leaderboard() where member_id=auth.uid()")),0)
await exec("update tasks set shared=true,due_at=now()-interval '1 hour';update tasks set status='done'")
assert.equal(Number(await val("select xp from orema_leaderboard() where member_id=auth.uid()")),10)
await as(2)
assert.equal(Number(await val("select count(*) from tasks where shared")),1)
assert.equal((await db.query("update tasks set status='todo' where shared returning id")).rows.length,0)
console.log('PASS')
} catch(e){console.error(e.message,e.position,e.where,e.query?.slice(+e.position-70,+e.position+100));process.exitCode=1}
await db.close()
