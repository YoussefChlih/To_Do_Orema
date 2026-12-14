import { db, optionalQuery, unwrap } from './client.js';

/**
 * Fetch public/member study rooms if the V2 table is deployed.
 */
export async function fetchStudyRooms() {
  return optionalQuery(
    db.from('study_rooms').select('*').order('created_at', { ascending: false }),
    []
  );
}

export async function createStudyRoom({ name, subject, is_public = true, focus_minutes = 25, break_minutes = 5 }) {
  return unwrap(
    db
      .from('study_rooms')
      .insert({ name, subject, is_public, focus_minutes, break_minutes })
      .select('*')
      .single()
  );
}

/**
 * Connect to a synchronized Study Room using Supabase Realtime Presence + Broadcast.
 * Works even without extra backend servers using authoritative UTC timestamps.
 */
export function connectStudyRoomChannel({ roomId, user, onPresenceSync, onTimerBroadcast, onChatBroadcast }) {
  const channel = db.channel(`orema-room-${roomId}`, {
    config: { presence: { key: user.id } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const participants = Object.values(state).flat();
      onPresenceSync?.(participants);
    })
    .on('broadcast', { event: 'timer' }, ({ payload }) => {
      onTimerBroadcast?.(payload);
    })
    .on('broadcast', { event: 'chat' }, ({ payload }) => {
      onChatBroadcast?.(payload);
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          user_id: user.id,
          name: user.displayName || 'Étudiant',
          status: 'focusing',
          joined_at: new Date().toISOString(),
        });
      }
    });

  return channel;
}
