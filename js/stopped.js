// What the player reads when the game cannot start, and the screen it stands on.
/** Plain words for whatever went wrong. Never the raw message. */
export function whyStopped(e) {
  const raw = String(e?.message ?? e ?? '');
  if (/webgl/i.test(raw))
    return 'This browser is not giving the game any 3D graphics. Turn on hardware acceleration in its settings and restart it, or open this page in an up-to-date Chrome, Edge or Firefox.';
  if (/could not load|fetch|network|load failed|import/i.test(raw)) return 'Part of the game did not arrive. Check your connection, then try again.';
  return 'The engine stalled while starting. Try again, and if it stays like this, restart the browser.';
}
/** Turns the loading screen into that message with one button. Works before anything else has loaded. */
export function showStopped(e) {
  const box = document.getElementById('load'),
    text = document.getElementById('lmsg');
  if (!box || !text) return;
  box.classList.remove('gone');
  box.classList.add('stopped');
  text.textContent = whyStopped(e);
  text.setAttribute('role', 'alert');
  if (!document.getElementById('retry')) {
    const b = document.createElement('button');
    b.id = 'retry';
    b.textContent = 'Try again';
    b.onclick = () => location.reload();
    box.append(b);
    b.focus({ preventScroll: true });
  }
}
