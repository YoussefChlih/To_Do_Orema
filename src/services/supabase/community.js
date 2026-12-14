import { db, unwrap } from './client.js';

export async function fetchChannels() {
  return unwrap(db.from('channels').select('*').order('slug'));
}

export async function fetchChannelMessages(channel) {
  const rows = await unwrap(
    db
      .from('messages')
      .select('*')
      .eq('channel', channel)
      .order('created_at', { ascending: false })
      .limit(80)
  );
  return rows.reverse();
}

export async function fetchDirectMessages(myId, otherId) {
  const rows = await unwrap(
    db
      .from('messages')
      .select('*')
      .is('channel', null)
      .or(`and(sender.eq.${myId},recipient.eq.${otherId}),and(sender.eq.${otherId},recipient.eq.${myId})`)
      .order('created_at', { ascending: false })
      .limit(80)
  );
  return rows.reverse();
}

export async function sendChannelMessage(channel, body) {
  return unwrap(db.from('messages').insert({ channel, body }).select('*').single());
}

export async function sendDirectMessage(recipient, body) {
  return unwrap(db.from('messages').insert({ recipient, body }).select('*').single());
}

export async function updateMessage(id, body) {
  return unwrap(db.from('messages').update({ body }).eq('id', id).select('*').single());
}

export async function deleteMessage(id) {
  return unwrap(db.from('messages').delete().eq('id', id));
}

export async function fetchNotifications() {
  return unwrap(
    db.from('notifications').select('*').order('created_at', { ascending: false }).limit(30)
  );
}

export async function markNotificationRead(id) {
  return unwrap(db.from('notifications').update({ is_read: true }).eq('id', id));
}

export function subscribeToChannelMessages(channel, onMessage) {
  if (import.meta.env.DEV) return null;
  return db
    .channel(`salon-${channel}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'messages', filter: `channel=eq.${channel}` },
      onMessage
    )
    .subscribe();
}
