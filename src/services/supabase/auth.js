import { db, unwrap } from './client.js';

export async function checkGoogleProvider() {
  try {
    const base = import.meta.env.DEV ? location.origin : SUPABASE_URL;
    const res = await fetch(`${base}/auth/v1/settings`, {
      headers: { apikey: PUBLIC_KEY },
    });
    if (!res.ok) return false;
    const settings = await res.json();
    return Boolean(settings.external?.google);
  } catch {
    return false;
  }
}

export async function signUpWithEmail({ email, password, name, gender }) {
  return unwrap(
    db.auth.signUp({
      email,
      password,
      options: {
        data: { name: name.trim(), gender },
        emailRedirectTo: `${location.origin}/`,
      },
    })
  );
}

export async function signInWithEmail({ email, password }) {
  return unwrap(db.auth.signInWithPassword({ email, password }));
}

export async function signInWithGoogle() {
  const data = await unwrap(
    db.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/`,
        skipBrowserRedirect: true,
      },
    })
  );
  const target = new URL(data.url);
  location.assign(`${SUPABASE_URL}${target.pathname}${target.search}`);
}

export async function sendPasswordReset(email) {
  return unwrap(
    db.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/`,
    })
  );
}

export async function updatePassword(newPassword) {
  return unwrap(db.auth.updateUser({ password: newPassword }));
}

export async function signOutLocal() {
  return unwrap(db.auth.signOut({ scope: 'local' }));
}
