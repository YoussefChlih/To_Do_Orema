import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast } from '../../utils/dom.js';
import { connectStudyRoomChannel } from '../../services/supabase/study-rooms.js';

let roomChannel = null;
let roomTick = null;
let activeRoomId = 'salle-generale';
let roomTimer = { running: false, durationSec: 1500, startedAtMs: null, mode: 'focus' };
let roomParticipants = [];
let roomMessages = [];

export function leaveStudyRoom(db) {
  if (roomTick) {
    clearInterval(roomTick);
    roomTick = null;
  }
  if (roomChannel && db) {
    db.removeChannel(roomChannel);
    roomChannel = null;
  }
}

export function renderStudyRoomsView(slot, { db }) {
  const myProfile = store.profiles.find((p) => p.id === store.user?.id);
  const rooms = [
    { id: 'salle-generale', name: 'Salle Principale · Pomodoro 25/5', subject: 'Multi-matières' },
    { id: 'salle-deep-work', name: 'Deep Work · 50/10', subject: 'Révisions intensives' },
    ...store.studyRooms.map((r) => ({ id: r.id, name: r.name, subject: r.subject || 'Groupe' })),
  ];

  function paintRoom() {
    const remaining = roomTimer.running && roomTimer.startedAtMs
      ? Math.max(0, roomTimer.durationSec - Math.floor((Date.now() - roomTimer.startedAtMs) / 1000))
      : roomTimer.durationSec;
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');

    const clockEl = slot.querySelector('#room-clock');
    if (clockEl) clockEl.textContent = `${mm}:${ss}`;

    const partEl = slot.querySelector('#room-participants');
    if (partEl) {
      partEl.innerHTML = roomParticipants.length
        ? roomParticipants.map((p) => `<span class="pill pill-success">${esc(p.name)}</span>`).join('')
        : '<small class="muted">En attente de participants…</small>';
    }

    const chatEl = slot.querySelector('#room-chat-box');
    if (chatEl) {
      chatEl.innerHTML = roomMessages.length
        ? roomMessages.map((m) => `<div class="chat-msg"><small><strong>${esc(m.name)}</strong></small><div>${esc(m.body)}</div></div>`).join('')
        : '<small class="muted">Aucun message dans cette salle.</small>';
      chatEl.scrollTop = chatEl.scrollHeight;
    }
  }

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.studyRooms'))}</h1>
        <small>Salles synchronisées en temps réel via Supabase Presence & Broadcast.</small>
      </div>
    </div>

    <div class="row">
      ${rooms
        .map(
          (r) => `
        <button type="button" class="btn btn-sm ${activeRoomId === r.id ? 'btn-primary' : ''}" data-select-room="${esc(r.id)}">
          ${esc(r.name)}
        </button>`
        )
        .join('')}
    </div>

    <div class="grid-main">
      <section class="card stack" style="align-items:center">
        <span class="pill">${esc(rooms.find((r) => r.id === activeRoomId)?.subject || 'Focus')}</span>
        <div class="timer-display" id="room-clock">25:00</div>
        <div class="row">
          <button type="button" id="room-start-focus" class="btn btn-primary btn-sm">Lancer 25 min</button>
          <button type="button" id="room-start-break" class="btn btn-sm">Pause 5 min</button>
          <button type="button" id="room-reset" class="btn btn-sm">Réinitialiser</button>
        </div>
        <div class="stack" style="width:100%;margin-top:12px">
          <h3>Participants en ligne</h3>
          <div class="row" id="room-participants"></div>
        </div>
      </section>

      <section class="card stack">
        <h2>Chat de la salle</h2>
        <div id="room-chat-box" class="chat-thread"></div>
        <form id="room-chat-form" class="row">
          <input class="input grow" name="body" required maxlength="500" placeholder="Encourager le groupe…">
          <button type="submit" class="btn btn-primary btn-sm">Envoyer</button>
        </form>
      </section>
    </div>
  `;

  function connect() {
    leaveStudyRoom(db);
    roomChannel = connectStudyRoomChannel({
      roomId: activeRoomId,
      user: { id: store.user.id, displayName: myProfile?.display_name || 'Étudiant' },
      onPresenceSync: (list) => {
        roomParticipants = list;
        paintRoom();
      },
      onTimerBroadcast: (payload) => {
        roomTimer = payload;
        paintRoom();
      },
      onChatBroadcast: (payload) => {
        roomMessages = [...roomMessages.slice(-49), payload];
        paintRoom();
      },
    });
    roomTick = setInterval(paintRoom, 1000);
    paintRoom();
  }

  connect();

  slot.querySelectorAll('[data-select-room]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeRoomId = btn.dataset.selectRoom;
      roomMessages = [];
      renderStudyRoomsView(slot, { db });
    });
  });

  function broadcastTimer(next) {
    roomTimer = next;
    paintRoom();
    roomChannel?.send({ type: 'broadcast', event: 'timer', payload: next }).catch(() => {
      showToast('Synchronisation temps réel indisponible.');
    });
  }

  slot.querySelector('#room-start-focus')?.addEventListener('click', () => {
    broadcastTimer({ running: true, durationSec: 1500, startedAtMs: Date.now(), mode: 'focus' });
  });
  slot.querySelector('#room-start-break')?.addEventListener('click', () => {
    broadcastTimer({ running: true, durationSec: 300, startedAtMs: Date.now(), mode: 'break' });
  });
  slot.querySelector('#room-reset')?.addEventListener('click', () => {
    broadcastTimer({ running: false, durationSec: 1500, startedAtMs: null, mode: 'focus' });
  });

  slot.querySelector('#room-chat-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input[name="body"]');
    const body = input.value.trim();
    if (!body) return;
    const msg = { name: myProfile?.display_name || 'Étudiant', body };
    roomMessages = [...roomMessages.slice(-49), msg];
    input.value = '';
    paintRoom();
    await roomChannel?.send({ type: 'broadcast', event: 'chat', payload: msg });
  });
}
