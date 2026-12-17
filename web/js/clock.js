// Time as the story counts it. It stands still while the pause menu is open, so everything timed with it goes on from where it was.
let held = null, lost = 0; const timers = new Set();
export const now = (real = performance.now()) => (held ?? real) - lost;
const arm = t => { t.id = setTimeout(() => { timers.delete(t); t.run(); }, t.at - now()); };
// Like setTimeout, but answers with the function that cancels it.
export function after(ms, run) { const t = { run, at: now() + ms }; timers.add(t); if (held === null) arm(t); return () => { timers.delete(t); clearTimeout(t.id); }; }
export function hold(on) {
  if (on === (held !== null)) return;
  if (on) { held = performance.now(); for (const t of timers) clearTimeout(t.id); } else { lost += performance.now() - held; held = null; for (const t of timers) arm(t); }
}
