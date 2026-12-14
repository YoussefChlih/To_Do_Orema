import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatDateTime, toCommunityDayKey } from '../../utils/date.js';
import { startFocusSession, stopFocusSession, upsertDailyReview } from '../../services/supabase/focus.js';

const STORAGE_KEY = 'orema_pomodoro_v2';

function loadLocalTimer() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalTimer(state) {
  try {
    if (!state) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

let timerInterval = null;

export function stopFocusTick() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

export function renderFocusView(slot, { onRefresh }) {
  stopFocusTick();

  const openSession = store.focusSessions.find((s) => !s.finished_at);
  let local = loadLocalTimer() || {
    preset: '25/5',
    workMinutes: 25,
    breakMinutes: 5,
    mode: 'pomodoro', // pomodoro | stopwatch | break
    paused: false,
    accumulatedSec: 0,
    resumedAtMs: openSession ? Date.parse(openSession.started_at) : null,
  };

  if (openSession && !local.resumedAtMs && !local.paused) {
    local.resumedAtMs = Date.parse(openSession.started_at);
    saveLocalTimer(local);
  }

  const todayKey = toCommunityDayKey();
  const todayReview = store.dailyReviews.find((r) => r.day === todayKey);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.focus'))}</h1>
        <small>Chronomètre basé sur horodatage serveur, reprise après actualisation et bilan quotidien.</small>
      </div>
    </div>

    <div class="grid-main">
      <section class="card stack">
        <div class="spread">
          <h2>${openSession ? `Session en cours : ${esc(openSession.subject)}` : 'Nouvelle session Focus'}</h2>
          <div class="row">
            <button type="button" class="btn btn-sm ${local.preset === '25/5' ? 'btn-primary' : ''}" data-preset="25/5" ${openSession ? 'disabled' : ''}>25 / 5</button>
            <button type="button" class="btn btn-sm ${local.preset === '50/10' ? 'btn-primary' : ''}" data-preset="50/10" ${openSession ? 'disabled' : ''}>50 / 10</button>
            <button type="button" class="btn btn-sm ${local.preset === 'stopwatch' ? 'btn-primary' : ''}" data-preset="stopwatch" ${openSession ? 'disabled' : ''}>Chrono libre</button>
          </div>
        </div>

        <div class="stack" style="align-items:center;padding:24px 0">
          <div class="pill ${local.mode === 'break' ? 'pill-success' : ''}" id="focus-phase-label">
            ${local.mode === 'break' ? 'Pause' : local.mode === 'stopwatch' ? 'Chronomètre libre' : `Pomodoro ${local.workMinutes} min`}
          </div>
          <div class="timer-display" id="focus-clock">25:00</div>
        </div>

        ${
          openSession
            ? `<div class="row" style="justify-content:center">
                <button type="button" id="btn-focus-pause" class="btn">
                  ${local.paused ? 'Reprendre' : 'Pause'}
                </button>
                <button type="button" id="btn-focus-break" class="btn">
                  ${local.mode === 'break' ? 'Passer la pause' : `Pause ${local.breakMinutes} min`}
                </button>
                <button type="button" id="btn-focus-stop" class="btn btn-primary">
                  Terminer la session
                </button>
              </div>`
            : `<form id="focus-start-form" class="form-grid">
                <div class="grid-2">
                  <div class="field">
                    <label for="focus-subject">Matière / Objectif</label>
                    <input id="focus-subject" class="input" name="subject" required maxlength="80" placeholder="Ex: Bases de données">
                  </div>
                  <div class="field">
                    <label for="focus-custom-min">Durée personnalisée (min)</label>
                    <input id="focus-custom-min" class="input" name="minutes" type="number" min="5" max="180" value="${local.workMinutes}">
                  </div>
                </div>
                <button type="submit" class="btn btn-primary">Démarrer la session</button>
              </form>`
        }
      </section>

      <section class="card stack">
        <h2>Bilan quotidien (${esc(todayKey)})</h2>
        <form id="daily-review-form" class="form-grid">
          <div class="field">
            <label for="rev-success">Réussites du jour</label>
            <textarea id="rev-success" class="textarea" name="successes" placeholder="Qu'as-tu accompli aujourd'hui ?">${esc(todayReview?.successes || '')}</textarea>
          </div>
          <div class="field">
            <label for="rev-obs">Obstacles rencontrés</label>
            <textarea id="rev-obs" class="textarea" name="obstacles" placeholder="Ce qui t'a freiné…">${esc(todayReview?.obstacles || '')}</textarea>
          </div>
          <div class="field">
            <label for="rev-next">Objectif de demain</label>
            <input id="rev-next" class="input" name="next_goal" value="${esc(todayReview?.next_goal || '')}" placeholder="Priorité #1 pour demain">
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${esc(t('common.save'))}</button>
        </form>
      </section>
    </div>

    <section class="card stack">
      <h2>Historique récent</h2>
      ${
        store.focusSessions.filter((s) => s.finished_at).length
          ? store.focusSessions
              .filter((s) => s.finished_at)
              .slice(0, 12)
              .map((s) => {
                const mins = Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000));
                return `
                  <div class="spread" style="padding:8px 0;border-bottom:1px solid var(--border)">
                    <div><strong>${esc(s.subject)}</strong><small> · ${formatDateTime(s.started_at, store.language)}</small></div>
                    <span class="pill">${mins} min</span>
                  </div>`;
              })
              .join('')
          : `<p class="muted">${esc(t('common.noData'))}</p>`
      }
    </section>
  `;

  function computeSeconds() {
    let elapsed = local.accumulatedSec || 0;
    if (!local.paused && local.resumedAtMs) {
      elapsed += Math.max(0, Math.floor((Date.now() - local.resumedAtMs) / 1000));
    }
    if (local.mode === 'stopwatch') return elapsed;
    const target = (local.mode === 'break' ? local.breakMinutes : local.workMinutes) * 60;
    return Math.max(0, target - elapsed);
  }

  function updateClock() {
    const el = slot.querySelector('#focus-clock');
    if (!el) return;
    const sec = openSession ? computeSeconds() : local.mode === 'stopwatch' ? 0 : local.workMinutes * 60;
    const mm = Math.floor(sec / 60);
    const ss = sec % 60;
    el.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  updateClock();
  if (openSession) {
    timerInterval = setInterval(updateClock, 1000);
  }

  slot.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      local.preset = p;
      if (p === '25/5') {
        local.mode = 'pomodoro';
        local.workMinutes = 25;
        local.breakMinutes = 5;
      } else if (p === '50/10') {
        local.mode = 'pomodoro';
        local.workMinutes = 50;
        local.breakMinutes = 10;
      } else {
        local.mode = 'stopwatch';
      }
      saveLocalTimer(local);
      renderFocusView(slot, { onRefresh });
    });
  });

  slot.querySelector('#focus-start-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const mins = Number(fd.minutes) || 25;
    if (local.mode !== 'stopwatch') local.workMinutes = mins;
    local.paused = false;
    local.accumulatedSec = 0;
    local.resumedAtMs = Date.now();
    saveLocalTimer(local);
    try {
      await startFocusSession(fd.subject.trim());
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });

  slot.querySelector('#btn-focus-pause')?.addEventListener('click', () => {
    if (local.paused) {
      local.paused = false;
      local.resumedAtMs = Date.now();
    } else {
      if (local.resumedAtMs) {
        local.accumulatedSec += Math.max(0, Math.floor((Date.now() - local.resumedAtMs) / 1000));
      }
      local.paused = true;
      local.resumedAtMs = null;
    }
    saveLocalTimer(local);
    renderFocusView(slot, { onRefresh });
  });

  slot.querySelector('#btn-focus-break')?.addEventListener('click', () => {
    local.mode = local.mode === 'break' ? 'pomodoro' : 'break';
    local.accumulatedSec = 0;
    local.paused = false;
    local.resumedAtMs = Date.now();
    saveLocalTimer(local);
    renderFocusView(slot, { onRefresh });
  });

  slot.querySelector('#btn-focus-stop')?.addEventListener('click', async () => {
    if (!openSession) return;
    try {
      await stopFocusSession(openSession.id);
      saveLocalTimer(null);
      showToast('Session terminée et enregistrée !');
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });

  slot.querySelector('#daily-review-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      await upsertDailyReview({
        day: todayKey,
        successes: fd.successes.trim(),
        obstacles: fd.obstacles.trim(),
        next_goal: fd.next_goal.trim(),
      });
      showToast('Bilan quotidien enregistré.');
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });
}
