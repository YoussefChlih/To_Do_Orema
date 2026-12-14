import { store, setState } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatTime } from '../../utils/date.js';
import {
  fetchChannelMessages,
  fetchDirectMessages,
  sendChannelMessage,
  sendDirectMessage,
  deleteMessage,
  subscribeToChannelMessages,
} from '../../services/supabase/community.js';

let activeSub = null;

export function detachCommunityRealtime(db) {
  if (activeSub && db) {
    db.removeChannel(activeSub);
    activeSub = null;
  }
}

export async function renderCommunityView(slot, { db }) {
  detachCommunityRealtime(db);
  const userId = store.user?.id;
  const isDm = Boolean(store.dmUserId);
  const otherMembers = store.profiles.filter((p) => p.id !== userId);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.community'))}</h1>
        <small>Salons du groupe et messages directs en temps réel.</small>
      </div>
    </div>

    <div class="grid-main">
      <section class="card stack">
        <div class="row">
          ${store.channels
            .map(
              (c) => `
            <button type="button" class="btn btn-sm ${!isDm && store.roomSlug === c.slug ? 'btn-primary' : ''}" data-channel="${esc(c.slug)}">
              # ${esc(c.label)}
            </button>`
            )
            .join('')}
        </div>

        <div id="community-thread" class="chat-thread">
          <div class="skeleton" style="width:60%"></div>
          <div class="skeleton" style="width:45%"></div>
        </div>

        ${
          !isDm && store.roomSlug === 'announcements' && store.role === 'member'
            ? '<small class="muted">Les annonces sont réservées aux administrateurs.</small>'
            : `<form id="community-msg-form" class="row">
                <input class="input grow" name="body" maxlength="3000" required placeholder="${isDm ? 'Message privé…' : `Message dans #${esc(store.roomSlug)}…`}">
                <button type="submit" class="btn btn-primary btn-sm">Envoyer</button>
              </form>`
        }
      </section>

      <aside class="card stack">
        <h2>Messages directs</h2>
        ${
          otherMembers.length
            ? otherMembers
                .map(
                  (m) => `
              <button type="button" class="btn btn-sm ${store.dmUserId === m.id ? 'btn-primary' : ''}" style="justify-content:flex-start" data-dm-user="${m.id}">
                <i data-lucide="user"></i> ${esc(m.display_name)}
              </button>`
                )
                .join('')
            : `<p class="muted">${esc(t('common.noData'))}</p>`
        }
      </aside>
    </div>
  `;

  async function loadThread() {
    const threadEl = slot.querySelector('#community-thread');
    if (!threadEl) return;
    try {
      const msgs = isDm
        ? await fetchDirectMessages(userId, store.dmUserId)
        : await fetchChannelMessages(store.roomSlug);
      threadEl.innerHTML = msgs.length
        ? msgs
            .map((m) => {
              const senderName = store.profiles.find((p) => p.id === m.sender)?.display_name || 'Étudiant';
              const canDel = m.sender === userId || (!isDm && store.role !== 'member');
              return `
                <div class="chat-msg">
                  <div class="spread" style="margin-bottom:4px">
                    <small><strong>${esc(senderName)}</strong> · ${formatTime(m.created_at, store.language)}</small>
                    ${canDel ? `<button type="button" class="btn btn-ghost btn-sm" data-del-msg="${m.id}" aria-label="Supprimer">✕</button>` : ''}
                  </div>
                  <div>${esc(m.body)}</div>
                </div>`;
            })
            .join('')
        : `<p class="muted">Aucun message pour le moment.</p>`;
      threadEl.scrollTop = threadEl.scrollHeight;

      threadEl.querySelectorAll('[data-del-msg]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await deleteMessage(btn.dataset.delMsg);
            await loadThread();
          } catch (err) {
            showToast(formatError(err));
          }
        });
      });
    } catch (err) {
      showToast(formatError(err));
    }
  }

  await loadThread();

  if (!isDm) {
    activeSub = subscribeToChannelMessages(store.roomSlug, () => {
      loadThread();
    });
  }

  slot.querySelectorAll('[data-channel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ roomSlug: btn.dataset.channel, dmUserId: null });
      renderCommunityView(slot, { db });
    });
  });

  slot.querySelectorAll('[data-dm-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ dmUserId: btn.dataset.dmUser });
      renderCommunityView(slot, { db });
    });
  });

  slot.querySelector('#community-msg-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input[name="body"]');
    const body = input.value.trim();
    if (!body) return;
    try {
      if (isDm) await sendDirectMessage(store.dmUserId, body);
      else await sendChannelMessage(store.roomSlug, body);
      input.value = '';
      await loadThread();
    } catch (err) {
      showToast(formatError(err));
    }
  });
}
