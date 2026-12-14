import { db, optionalQuery, unwrap } from './client.js';

export async function fetchProfiles() {
  return unwrap(db.from('profiles').select('id,display_name,username,bio,avatar_url,created_at'));
}

export async function updateProfile(userId, patch) {
  return unwrap(db.from('profiles').update(patch).eq('id', userId).select('*').single());
}

export async function fetchMyRole(userId) {
  return unwrap(db.from('user_roles').select('role').eq('user_id', userId).single());
}

export async function fetchAllRoles() {
  return optionalQuery(db.from('user_roles').select('user_id,role'), []);
}

export async function updateUserRole(userId, role) {
  return unwrap(db.from('user_roles').update({ role }).eq('user_id', userId).select('*').single());
}

export async function fetchPreferences(userId) {
  return unwrap(db.from('preferences').select('*').eq('user_id', userId).single());
}

export async function updatePreferences(userId, patch) {
  return unwrap(
    db.from('preferences').update(patch).eq('user_id', userId).select('*').single()
  );
}
