/**
 * Escape untrusted strings before inserting into HTML templates.
 */
export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const qs = (selector, scope = document) => scope.querySelector(selector);
export const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

let toastTimer = null;

/**
 * Show a temporary accessible status toast.
 */
export function showToast(message, durationMs = 5000) {
  const el = qs('#toast');
  if (!el) return;
  clearTimeout(toastTimer);
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, durationMs);
}

const KNOWN_ERRORS = {
  'Invalid login credentials': 'Email ou mot de passe incorrect.',
  'Email not confirmed': 'Confirme ton adresse email avant de te connecter.',
  'Failed to fetch': 'Connexion à Supabase impossible. Vérifie le réseau.',
  'User already registered': 'Un compte existe déjà avec cet email.',
};

export function formatError(err) {
  const msg = err?.message || String(err || 'Erreur inconnue');
  return KNOWN_ERRORS[msg] || msg;
}
