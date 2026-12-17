// Phones play in landscape. Android turns the screen when a full-screen page asks for it. An iPhone offers a page neither that nor full screen:
// there `turned` lays the game on its side while the phone is upright (style.css), and has no effect once the phone itself lies on its side.
const { classList } = document.documentElement, upright = matchMedia('(orientation: portrait)');
export const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; // tablets are wider
export const onSide = () => classList.contains('turned') && upright.matches;
export async function landscape() {
  let locked = false; try { await screen.orientation.lock('landscape'); locked = true; } catch { /* this browser cannot */ } classList.toggle('turned', !locked);
}
// A swipe down over `area`, down as the game stands (on an upright iPhone that is towards the screen's left), runs `then`: one finger, an eighth of the screen's short side, more down than sideways, within 0.8 s.
// Touch events, as the browser stops sending pointer events once it takes a moving finger for a pan; style.css keeps that pan from pulling the page down to reload it.
export function onSwipeDown(area, then) {
  let from = null, swiped = -Infinity; const quiet = { passive: true };
  area.addEventListener('touchstart', e => { const [t] = e.touches; from = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null; }, quiet);
  area.addEventListener('touchcancel', () => { from = null; }, quiet);
  area.addEventListener('touchend', e => {
    const start = from, [t] = e.changedTouches; from = null; if (!start || e.touches.length || e.timeStamp - start.at > 800) return;
    let dx = t.clientX - start.x, dy = t.clientY - start.y; if (onSide()) [dx, dy] = [dy, -dx];
    if (dy > Math.min(innerWidth, innerHeight) / 8 && dy > 2 * Math.abs(dx)) { swiped = e.timeStamp; then(); }
  }, quiet);
  area.addEventListener('click', e => { if (e.timeStamp - swiped < 500) { e.stopPropagation(); e.preventDefault(); } }, { capture: true }); // a swipe is no tap: the line stays
}
