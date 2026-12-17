// The main page, which shows until the game starts. PLAY (#begin) waits for game.js to read the game's files; pressing it takes this page away.
// About, Downloads and Other games each have an address (#about and so on), so the browser's own Back leaves them too.
const $ = id => document.getElementById(id), intro = $('intro'), home = $('home'), begin = $('begin'), pages = [...intro.querySelectorAll('.page')];
const playing = new AbortController(), { signal } = playing, on = (target, type, run) => target.addEventListener(type, run, { signal });
const pageAt = url => pages.find(p => `#${p.id}` === new URL(url).hash);
const middle = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
let opener = begin, entered = false, lit = null; // the button that opened a page, and whether the main page is the step before it in the browser's history

// Lights what is selected. By hand, as browsers send no focus event while their window is in the background.
function light(b) { if (b === lit) return; lit?.classList.remove('lit'); lit = b; b?.classList.add('lit'); }
function select(b, options) { b?.focus(options); light(b); }
function show(page) {
  home.hidden = !!page; for (const p of pages) p.hidden = p !== page;
  select(page ? page.querySelector('.games a, .back') : opener.disabled ? null : opener, { preventScroll: true }); if (page) page.querySelector('.body').scrollTop = 0;
}
// The game's files are there, so it can be played.
export function ready() { begin.disabled = false; begin.ariaLabel = 'Play'; if (!lit) select(begin, { preventScroll: true }); }
function leave() { if (entered) history.back(); else { history.replaceState(null, '', location.pathname + location.search); show(); } }

on(window, 'hashchange', e => { const page = pageAt(e.newURL); entered = !!page && !pageAt(e.oldURL); show(page); });
on(intro, 'click', e => {
  const link = e.target.closest('a[href^="#"]'); if (e.target.closest('.back')) leave(); if (!link) return;
  if (home.contains(link)) opener = link; else { e.preventDefault(); history.replaceState(null, '', link.href); show(pageAt(link.href)); } // from one page to another: Back still leads to the main page
});
on(intro, 'focusin', e => light(e.target.closest('a, button')));
on(intro, 'pointermove', e => { const b = e.pointerType === 'mouse' && e.target.closest('a, button:not(:disabled)'); if (b && b !== lit) select(b, { preventScroll: true }); });
on(intro, 'mousedown', e => { if (!e.target.closest('a, button, .body')) e.preventDefault(); }); // a click on empty space keeps the current button lit
on(window, 'keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const page = pages.find(p => !p.hidden), at = lit ?? document.activeElement;
  if (e.key === 'Escape') { if (page && !e.repeat) leave(); return; }
  if (e.key === ' ' && document.activeElement.matches('#intro a')) { e.preventDefault(); at.click(); return; }
  const body = page?.querySelector('.body'), leap = { PageUp: -0.85, PageDown: 0.85 }[e.key]; if (leap && body) { e.preventDefault(); body.scrollBy(0, leap * body.clientHeight); return; }
  const way = ARROWS[e.key]; if (!way) return; e.preventDefault();
  const all = [...(page ?? home).querySelectorAll('a, button:not(:disabled)')]; if (!all.includes(at)) { select(all[0]); return; }
  // The nearest one that way; being off to the side counts three times.
  const [x, y] = middle(at), far = b => { const [bx, by] = middle(b), dx = bx - x, dy = by - y, ahead = dx * way[0] + dy * way[1]; return ahead > 4 ? ahead + 3 * Math.abs(dx * way[1] + dy * way[0]) : Infinity; };
  const [gap, next] = all.map(b => [far(b), b]).sort((a, b) => a[0] - b[0])[0], unseen = body?.contains(next) && !body.contains(at) && (middle(next)[1] < body.getBoundingClientRect().top || middle(next)[1] > body.getBoundingClientRect().bottom); // a link scrolled out of sight: first the text moves
  if (gap < Infinity && !unseen) select(next); else if (way[1]) body?.scrollBy(0, way[1] * 60);
});
on(begin, 'click', () => playing.abort());

if (pageAt(location.href)) show(pageAt(location.href));
