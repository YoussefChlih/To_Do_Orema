import { db, unwrap } from './client.js';

export async function fetchLeaderboard(periodName = 'week') {
  return unwrap(db.rpc('orema_leaderboard', { period_name: periodName }));
}

export async function fetchXpEvents() {
  return unwrap(db.from('xp_events').select('*').order('earned_at', { ascending: false }).limit(200));
}

export async function fetchChallenges() {
  return unwrap(db.from('challenges').select('*').order('ends_at', { ascending: true }));
}

export async function fetchParticipants() {
  return unwrap(db.from('participants').select('*'));
}

export async function createChallenge(payload) {
  return unwrap(db.from('challenges').insert(payload).select('*').single());
}

export async function deleteChallenge(id) {
  return unwrap(db.from('challenges').delete().eq('id', id));
}

export async function joinChallenge(challengeId) {
  return unwrap(db.from('participants').insert({ challenge_id: challengeId }));
}

export async function leaveChallenge(challengeId, userId) {
  return unwrap(
    db.from('participants').delete().eq('challenge_id', challengeId).eq('user_id', userId)
  );
}
