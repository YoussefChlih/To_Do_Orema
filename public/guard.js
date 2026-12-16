// Run before loading the app or initializing the Supabase PKCE client.
(() => {
  function cleanAddress() {
    const url = new URL(location.href);
    const sensitive =
      /^(email|password|passwd|confirm_password|new_password|access_token|refresh_token|provider_token|provider_refresh_token|id_token|token)$/i;
    let changed = false;
    for (const key of [...url.searchParams.keys()]) {
      if (sensitive.test(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed) history.replaceState(history.state, "", url.href);
  }
  cleanAddress();
  window.addEventListener("pageshow", cleanAddress);
  window.addEventListener("popstate", cleanAddress);
  // Auth and all forms use JS requests. Never fall back to browser navigation.
  document.addEventListener("submit", (event) => event.preventDefault(), true);
})();
