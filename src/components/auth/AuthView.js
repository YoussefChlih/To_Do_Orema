import { store, setState } from '../../state/store.js';
import { t, applyLanguageAndTheme } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  sendPasswordReset,
} from '../../services/supabase/auth.js';

let authMode = 'login'; // login | signup | forgot

export function renderAuthView(root) {
  const isSignup = authMode === 'signup';
  const isForgot = authMode === 'forgot';

  root.innerHTML = `
    <div class="auth-layout">
      <section class="auth-hero">
        <div class="spread">
          <div class="brand">
            <span class="brand-mark"><i data-lucide="book-open"></i></span>
            <span>${esc(t('appName'))}</span>
          </div>
          <select id="auth-lang" class="select" style="width:auto;background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25)" aria-label="Language">
            <option value="fr" ${store.language === 'fr' ? 'selected' : ''}>FR</option>
            <option value="en" ${store.language === 'en' ? 'selected' : ''}>EN</option>
            <option value="ar" ${store.language === 'ar' ? 'selected' : ''}>AR</option>
          </select>
        </div>
        <div class="stack">
          <h1>${esc(t('tagline'))}</h1>
          <p>${esc(t('authSubtitle'))}</p>
        </div>
        <div class="row" style="gap:14px;opacity:0.9">
          <span class="pill" style="background:rgba(255,255,255,0.15);color:#fff">Kanban & FullCalendar</span>
          <span class="pill" style="background:rgba(255,255,255,0.15);color:#fff">Focus Pomodoro</span>
          <span class="pill" style="background:rgba(255,255,255,0.15);color:#fff">XP & Ligues</span>
        </div>
      </section>

      <section class="auth-panel">
        <div class="stack" style="gap:6px">
          <h1>${esc(isForgot ? t('forgotPassword') : isSignup ? t('signup') : t('login'))}</h1>
          <small>${esc(t('authSubtitle'))}</small>
        </div>

        <form id="auth-form" class="form-grid">
          ${
            isSignup
              ? `<div class="field">
                  <label for="auth-name">${esc(t('displayName'))}</label>
                  <input id="auth-name" class="input" name="name" required maxlength="60" autocomplete="nickname">
                </div>`
              : ''
          }
          <div class="field">
            <label for="auth-email">${esc(t('email'))}</label>
            <input id="auth-email" class="input" name="email" type="email" required autocomplete="email" placeholder="etudiant@universite.ma">
          </div>
          ${
            !isForgot
              ? `<div class="field">
                  <label for="auth-pass">${esc(t('password'))}</label>
                  <input id="auth-pass" class="input" name="password" type="password" required minlength="8" autocomplete="${isSignup ? 'new' : 'current'}-password" placeholder="••••••••">
                </div>`
              : ''
          }
          <button type="submit" class="btn btn-primary" style="width:100%">
            ${esc(isForgot ? t('common.save') : isSignup ? t('signup') : t('login'))}
            <i data-lucide="arrow-right"></i>
          </button>
        </form>

        ${
          !isForgot
            ? `<button type="button" id="btn-google-auth" class="btn" style="width:100%" ${store.googleEnabled ? '' : 'disabled'}>
                ${esc(t('continueGoogle'))}
              </button>
              ${store.googleEnabled ? '' : `<small style="text-align:center">${esc(t('googleUnavailable'))}</small>`}`
            : ''
        }

        <div class="spread" style="font-size:0.85rem">
          <button type="button" class="btn btn-ghost btn-sm" data-auth-mode="${isSignup ? 'login' : 'signup'}">
            ${esc(isSignup ? t('login') : t('signup'))}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-auth-mode="${isForgot ? 'login' : 'forgot'}">
            ${esc(isForgot ? t('login') : t('forgotPassword'))}
          </button>
        </div>
      </section>
    </div>
  `;

  root.querySelector('#auth-lang')?.addEventListener('change', (e) => {
    const lang = e.target.value;
    localStorage.setItem('orema_lang', lang);
    setState({ language: lang });
    applyLanguageAndTheme(lang, store.theme, store.accent);
    renderAuthView(root);
  });

  root.querySelectorAll('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      authMode = btn.dataset.authMode;
      renderAuthView(root);
    });
  });

  root.querySelector('#btn-google-auth')?.addEventListener('click', () => {
    signInWithGoogle().catch((e) => showToast(formatError(e)));
  });

  root.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      if (isForgot) {
        await sendPasswordReset(fd.email);
        showToast(t('resetPasswordSent'));
        authMode = 'login';
        renderAuthView(root);
      } else if (isSignup) {
        const res = await signUpWithEmail(fd);
        if (!res.session) {
          showToast('Vérifie ta boîte mail pour confirmer ton inscription.');
          authMode = 'login';
          renderAuthView(root);
        }
      } else {
        await signInWithEmail(fd);
      }
    } catch (err) {
      showToast(formatError(err));
    } finally {
      btn.disabled = false;
    }
  });
}
