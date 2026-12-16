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
  const email = root.querySelector('#auth-email')?.value || '';
  const isSignup = authMode === 'signup';
  const isForgot = authMode === 'forgot';

  root.innerHTML = `
    <div class="auth-layout">
      <div class="auth-hero" aria-hidden="true"></div>
      <main class="auth-panel">
        <div class="spread">
          <div class="brand">
            <span class="brand-mark"><i data-lucide="book-open"></i></span>
            <span>${esc(t('appName'))}</span>
          </div>
          <select id="auth-lang" class="select" style="width:auto" aria-label="Language">
            <option value="fr" ${store.language === 'fr' ? 'selected' : ''}>FR</option>
            <option value="en" ${store.language === 'en' ? 'selected' : ''}>EN</option>
            <option value="ar" ${store.language === 'ar' ? 'selected' : ''}>AR</option>
          </select>
        </div>
        <div class="stack" style="gap:6px">
          <h1>${esc(isForgot ? t('forgotPassword') : isSignup ? t('signup') : t('login'))}</h1>
          <small>${esc(t('authSubtitle'))}</small>
        </div>

        <form method="post" action="/" id="auth-form" aria-describedby="auth-error" class="form-grid">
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
            <input id="auth-email" class="input" value="${esc(email)}" type="email" required autocomplete="email" placeholder="etudiant@universite.ma">
          </div>
          ${
            !isForgot
              ? `<div class="field">
                  <label for="auth-pass">${esc(t('password'))}</label>
                  <div class="password-wrap"><input id="auth-pass" class="input" type="password" required minlength="8" autocomplete="${isSignup ? 'new' : 'current'}-password" placeholder="••••••••"><button type="button" id="reveal" class="btn btn-ghost" aria-controls="auth-pass" aria-pressed="false">${esc(t('showPassword'))}</button></div>
                </div>`
              : ''
          }
          <div id="auth-error" role="alert"></div>
          <button type="submit" class="btn btn-primary" style="width:100%">
            ${esc(isForgot ? t('common.save') : isSignup ? t('signup') : t('login'))}
            <i data-lucide="arrow-right"></i>
          </button>
        </form>

        <button type="button" id="btn-google-auth" class="btn" ${isForgot || !store.googleEnabled ? 'hidden' : ''}>${esc(t('continueGoogle'))}</button>

        <div class="spread" style="font-size:0.85rem">
          <button type="button" class="btn btn-ghost btn-sm" data-auth-mode="${isSignup ? 'login' : 'signup'}">
            ${esc(isSignup ? t('login') : t('signup'))}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" ${isForgot ? 'hidden' : ''} data-auth-mode="${isForgot ? 'login' : 'forgot'}">
            ${esc(isForgot ? t('login') : t('forgotPassword'))}
          </button>
        </div>
      </main>
    </div>
  `;

  root.querySelector('#reveal')?.addEventListener('click', (event) => {
    const input = root.querySelector('#auth-pass');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    event.currentTarget.setAttribute('aria-pressed', String(visible));
    event.currentTarget.textContent = t(visible ? 'hidePassword' : 'showPassword');
  });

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
    fd.email = root.querySelector('#auth-email').value.trim();
    fd.password = root.querySelector('#auth-pass')?.value;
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
      root.querySelector('#auth-error').textContent = formatError(err);
    } finally {
      btn.disabled = false;
    }
  });
}
