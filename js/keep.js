// Keeps the game on the device after the first visit. The work is done by sw.js; this only asks for it.
const here = () => 'serviceWorker' in navigator && isSecureContext;
/** Whether a file is on the device already. */
export async function kept(path) {
  try {
    return !!navigator.serviceWorker?.controller && !!(await (await caches.open('mx-files')).match(new URL(path, location.href), { ignoreSearch: true }));
  } catch {
    return false;
  }
}
/** Asks for a copy of everything this visit has used. */
export async function keep() {
  if (!here()) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage({ keep: [location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map(r => r.name)] });
  } catch {
    /* a page inside another page may not */
  }
}
