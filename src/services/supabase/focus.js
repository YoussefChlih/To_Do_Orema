import { db, unwrap } from './client.js';

export async function fetchFocusSessions() {
  return unwrap(
    db.from('focus_sessions').select('*').order('started_at', { ascending: false }).limit(100)
  );
}

export async function startFocusSession(subject) {
  return unwrap(db.from('focus_sessions').insert({ subject }).select('*').single());
}

export async function stopFocusSession(id) {
  return unwrap(
    db
      .from('focus_sessions')
      .update({ finished_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single()
  );
}

export async function fetchDailyReviews() {
  return unwrap(
    db.from('daily_reviews').select('*').order('day', { ascending: false }).limit(30)
  );
}

export async function upsertDailyReview({ day, successes, obstacles, next_goal }) {
  return unwrap(
    db
      .from('daily_reviews')
      .upsert({ day, successes, obstacles, next_goal }, { onConflict: 'user_id,day' })
      .select('*')
      .single()
  );
}
