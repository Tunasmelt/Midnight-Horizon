// Opens every menu and the HUD at the sizes of real phones, tablets and screens, and says what sticks out, is covered, or is too small for a finger.
//   npm run test:screens
import { openGame } from './browser.mjs';

const SIZES = [[320, 568, 1], [360, 740, 1], [568, 320, 1], [667, 375, 1], [740, 360, 1], [844, 390, 1], [932, 430, 1], [820, 1180, 1], [1180, 820, 1], [1366, 768, 0], [1366, 620, 0], [1280, 585, 0], [1536, 730, 0], [1100, 620, 0], [2560, 1080, 0]];
const { page, close } = await openGame(844, 390, '&fingers'), wrong = new Map;
const run = js => page.evaluate(code => new Function('g', `return (async()=>{${code}})()`)(window.__g), js), url = page.url();
/** Runs in the page: everything that is wrong with what is on the screen now. */
const inspect = fingers => {
  const W = innerWidth, H = innerHeight, out = new Set, name = e => `${e.id ? `#${e.id}` : e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20)}"`;
  const box = e => { if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return null; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
  const fixed = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return p; return null; };
  const scroller = e => { const f = fixed(e); for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowY + c.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return p; if (p === f || e === f) return null; } return null; };
  if (document.documentElement.scrollWidth > W + 1) out.add('the page is wider than the screen');
  for (const e of document.querySelectorAll('button,select')) {
    if (e.closest('#dbg,#debug')) continue; const r = box(e); if (!r) continue; const s = scroller(e), q = s?.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    if (!s && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.add(`off the screen: ${name(e)}`);
    // On a computer nothing of the menu or the showroom hides behind an edge that has to be scrolled, but for the long lists of parts and looks, which scroll by themselves.
    if (!fingers && e.closest('#menu,#garage') && !e.closest('#cars,#kit,#dress') && (r.bottom > H + 1 || s && r.bottom > q.bottom + 1)) out.add(`has to be scrolled to: ${name(e)}`);
    if (e.tagName === 'BUTTON' && !e.querySelector('small,em') && e.scrollWidth > e.clientWidth + 2) out.add(`text cut off: ${name(e)}`);
    if (fingers && (r.height < 32 || r.width < 32)) out.add(`too small for a finger: ${name(e)}`);
    if (!e.disabled && x > 0 && y > 0 && x < W && y < H && (!q || x > q.left && x < q.right && y > q.top && y < q.bottom)) { const t = document.elementFromPoint(x, y); if (s?.scrollTop && t?.closest('#tabs') && !e.closest('#tabs')) continue; if (t && t !== e && !e.contains(t) && !t.contains(e)) out.add(`covered: ${name(e)} by ${name(t)}`); }
  }
  return [...out];
};
// (Rows that slide under the sticky page names while scrolling are not covered: they scroll back out.)
for (const [w, h, fingers] of SIZES) {
  await page.setViewport({ width: w, height: h, isMobile: !!fingers, hasTouch: !!fingers }); await page.goto(fingers ? url : url.replace('&fingers', '')); await page.waitForFunction('document.body?.dataset.ui === "menu"', { timeout: 180000 }); await run("g.graphics('performance')");
  const look = async what => { await new Promise(r => setTimeout(r, 450)); for (const t of await page.evaluate(inspect, !!fingers)) { const k = `${what}: ${t}`; wrong.set(k, [...(wrong.get(k) || []), `${w}x${h}`]); } };
  await look('menu'); await run('g.ui.career(true)'); await look('level page'); await run('g.ui.career(false)'); await run('g.ui.tapes(true)'); await look('tapes, none found'); await run('g.ui.tapes(false)'); await run(`g.set.tapes={cars:{pony:0,hoshi:1,raijin:2,elster:3},aired:false};await g.ui.tapes(true);g.room.update(1/30);g.fade=0;game.frame(1/60)`); await look('tapes, four found'); await run(`g.ui.tapes(false);g.set.tapes={cars:{},aired:false}`); await run(`g.ui.settings(true,'mine')`); await look('settings, my set'); await run(`setFind.value='lag';setFind.dispatchEvent(new Event('input'))`); await look('settings, found'); await run(`setFind.value='';setFind.dispatchEvent(new Event('input'))`); await run(`document.querySelectorAll('.more').forEach(d=>d.open=true)`); for (const t of ['drive', 'setup', 'controls', 'world', 'picture', 'sound', 'credits']) { await run(`g.ui.settings(true,'${t}')`); await look(`settings, ${t}`); } await run('g.ui.settings(false)');
  await run('await g.ui.garage(true);g.room.update(1/30);g.fade=0;game.frame(1/60)'); await look('showroom, parts'); await run('kitBox.open=false;dressBox.open=true'); await look('showroom, looks'); await run('dressBox.open=false'); await look('showroom'); await run('kitBox.open=true;await g.ui.garage(false);g.party.show()'); await look('rooms');
  await run("g.toMenu();game.scene({mode:'journey',place:'coast',hour:'day',s:2000});for(let i=0;i<4;i++)game.frame(1/20)"); await look('driving'); await run("drawer.classList.add('open')"); await look('console'); await run("drawer.classList.remove('open')"); await run('g.pause(true)'); await look('pause'); await run('await g.ui.garage(true);g.room.update(1/30);g.fade=0;game.frame(1/60)'); await run('kitBox.open=false'); await look('showroom from the pause menu'); await run('await g.ui.garage(false)'); await run('g.pause(false)');
  await run("await game.town('checkpoint',0,{view:'chase'});for(let i=0;i<40;i++){g.tick(1/20,1/20);g.player.hide()}game.frame(1/60)"); await look('Downtown'); await run('g.ui.atlas(true)'); await look('full map'); await run('g.ui.atlas(false)');
  await run("await game.town('cruise',0,{view:'chase'});g.set.purse.cash=12345;for(let i=0;i<30;i++){g.tick(1/20,1/20);g.player.hide()}g.town.work.jobs.start(g.town.work.jobs.offers.find(o=>o.kind==='delivery'));g.ui.toast('');for(let i=0;i<4;i++){g.tick(1/20,1/20);g.player.hide()}game.frame(1/60)"); await look('Downtown at work'); await run('g.ui.film(true);game.frame(1/60)'); await look('replay and photos'); await run('g.ui.film(false)'); await look('pause at work');
  await run("const L=await import('/js/lag.js');g.toMenu();const R=L.STAGES.map(s=>({...s,...L.sum(Array(90).fill(40))}));g.ui.lagResult(R,L.judge(R,{mode:'quality'}),L.report(R,'A phone'))"); await look('lag test'); await run('g.toMenu()');
}
await close();
for (const [k, at] of wrong) console.log(`${k}  (${at.join(', ')})`);
console.log(`screens: ${SIZES.length} sizes, ${wrong.size ? `${wrong.size} things wrong` : 'all good'}`); process.exit(wrong.size ? 1 : 0);
