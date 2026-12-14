import { db, unwrap } from './client.js';

export async function fetchTasks() {
  return unwrap(db.from('tasks').select('*').order('due_at', { ascending: true }));
}

export async function createTask(payload) {
  return unwrap(db.from('tasks').insert(payload).select('*').single());
}

export async function updateTask(id, patch) {
  return unwrap(db.from('tasks').update(patch).eq('id', id).select('*').single());
}

export async function updateTaskStatus(id, status) {
  return unwrap(db.from('tasks').update({ status }).eq('id', id).select('*').single());
}

export async function deleteTask(id) {
  return unwrap(db.from('tasks').delete().eq('id', id));
}
