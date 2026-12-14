import { createClient } from '@supabase/supabase-js';

const runtimeUrl = import.meta.env.DEV ? location.origin : SUPABASE_URL;
const storageKey = 'orema-' + new URL(SUPABASE_URL).hostname;

export const db = createClient(runtimeUrl, PUBLIC_KEY, {
  auth: {
    storageKey,
    flowType: 'pkce',
  },
});

export async function unwrap(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

/**
 * Queries optional V2 tables gracefully if a migration has not yet been applied remotely.
 */
export async function optionalQuery(request, fallback = []) {
  try {
    const { data, error } = await request;
    if (error) return fallback;
    return data ?? fallback;
  } catch {
    return fallback;
  }
}
