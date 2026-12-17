// Phones play in landscape. Android turns the screen when a full-screen page asks for it. An iPhone offers a page neither that nor full screen:
// there `turned` lays the game on its side while the phone is upright (style.css), and has no effect once the phone itself lies on its side.
const { classList } = document.documentElement, upright = matchMedia('(orientation: portrait)');
export const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; // tablets are wider
export const onSide = () => classList.contains('turned') && upright.matches;
export async function landscape() {
  let locked = false; try { await screen.orientation.lock('landscape'); locked = true; } catch { /* this browser cannot */ } classList.toggle('turned', !locked);
}
// The touch screen's gestures over `area`, as the other two games have them. Each touch ends as one of these, never two:
// - a tap, left to the browser, which makes a click of it;
// - a drag over a list: `drag(target)` names the list under the finger, { axis, step, go, once }, and each `step` game pixels the finger
//   goes along `axis` the list goes one place with it (`go(1)` as the finger goes up or left); `go` answers false at the list's end. A
//   list that `once` names goes one place a touch, as the album's pages do;
// - a swipe: one finger, an eighth of the screen's short side, more one way than across, within 0.8 s. `swipe(way)` is told which way,
//   'down', 'up', 'left' or 'right' as the game stands (on an upright iPhone, down is towards the screen's left), and answers whether
//   it did something;
// - a hold: one finger kept still for half a second. `hold(target)` answers whether it did something, and the phone gives a short buzz;
//   what it answers may be a function, which is called when the last finger lifts (fast-forward lasts as long as the finger stays);
// - two fingers held: `two(true)` once both have been down for a fifth of a second, `two(false)` when one lifts.
// Every one but the tap swallows the click that would follow it. `unit()` is the size of a game pixel on the screen. A finger held still is
// the game's and not the phone's: Android's own menu for a held picture does not come, except where `menu(target)` keeps it (words to select).
// Touch events, as the browser stops sending pointer events once it takes a moving finger for a pan; style.css keeps that pan from
// pulling the page down to reload it, and two fingers from zooming it.
export function gestures(area, { unit, drag, swipe, hold, two, menu }) {
  const quiet = { passive: true }, STILL = 10, HOLD = 500, PAIR = 200;
  let t = null, timer = 0, swallowed = -Infinity; // the touch going on: where it began, and what it has turned out to be
  const turn = (dx, dy) => (onSide() ? [dy, -dx] : [dx, dy]), from = (e, f) => turn(f.clientX - t.x, f.clientY - t.y);
  const over = () => { clearTimeout(timer); if (t?.is === 'two') two(false); t?.release?.(); t = null; };
  area.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      over(); const [f] = e.touches; t = { x: f.clientX, y: f.clientY, at: e.timeStamp, target: e.target, is: null, list: drag(e.target), steps: 0, base: 0 };
      timer = setTimeout(() => { const did = t && !t.is && hold(t.target); if (did) { t.is = 'hold'; if (typeof did === 'function') t.release = did; if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(20); } }, HOLD); return;
    }
    if (!t || t.is === 'pair' || t.is === 'two') return; clearTimeout(timer);
    if (t.is) { if (t.is !== 'hold') t.is = 'gone'; return; } // a second finger on a drag: nothing more of this touch. A hold goes on until the last finger lifts
    t.is = 'pair'; timer = setTimeout(() => { if (t?.is === 'pair') { t.is = 'two'; two(true); } }, PAIR);
  }, quiet);
  area.addEventListener('touchmove', e => {
    if (!t || e.touches.length !== 1 || (t.is && t.is !== 'drag')) return;
    const [dx, dy] = from(e, e.touches[0]); if (!t.is && Math.hypot(dx, dy) > STILL) { clearTimeout(timer); if (t.list) t.is = 'drag'; }
    if (t.is !== 'drag') return; const { list } = t, want = Math.trunc(-(list.axis === 'y' ? dy : dx) / (list.step * unit()));
    if (list.once) { if (want && !t.steps) { t.steps = Math.sign(want); list.go(t.steps); } return; }
    while (want - t.base > t.steps) { if (list.go(1)) t.steps++; else t.base++; } // at the list's end the finger goes on alone
    while (want - t.base < t.steps) { if (list.go(-1)) t.steps--; else t.base--; }
  }, quiet);
  area.addEventListener('touchend', e => {
    if (!t) return;
    if (e.touches.length) { if (t.is === 'pair' || t.is === 'two') { if (t.is === 'two') two(false); clearTimeout(timer); t.is = 'gone'; } return; } // the rest waits for the last finger
    clearTimeout(timer); const was = t, [dx, dy] = from(e, e.changedTouches[0]), short = Math.min(innerWidth, innerHeight) / 8; t = null;
    if (!was.is && e.timeStamp - was.at <= 800) {
      const way = dy > short && dy > 2 * Math.abs(dx) ? 'down' : -dy > short && -dy > 2 * Math.abs(dx) ? 'up' : dx > short && dx > 2 * Math.abs(dy) ? 'right' : -dx > short && -dx > 2 * Math.abs(dy) ? 'left' : null;
      if (way && swipe(way)) was.is = 'swipe';
    }
    if (was.is === 'two') two(false); was.release?.();
    if (was.is) swallowed = e.timeStamp;
  }, quiet);
  area.addEventListener('touchcancel', over, quiet);
  area.addEventListener('contextmenu', e => { if (t && !menu?.(e.target)) e.preventDefault(); }); // while a finger is down: the hold's, not Android's (iOS has -webkit-touch-callout, style.css)
  area.addEventListener('click', e => { if (e.timeStamp - swallowed < 600) { e.stopPropagation(); e.preventDefault(); } }, { capture: true }); // no line goes on, no button is pressed
}
