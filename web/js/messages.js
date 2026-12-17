// The two message windows. Text is real page text, so it can be selected, read aloud or translated.
import { StoryLayer, scaleStory } from './story-text.js';
import { now, after } from './clock.js';
// The script writes a few signs with codes of its own, which other fonts would show as "kilo" or "metre".
const SIGNS = { '㌔': 'S²', '㍉': 'N²', '㌢': '‼', '㍍': '♥', '㌍': '⁉' }, plain = t => t.replace(/[㌔㍉㌢㍍㌍]/g, c => SIGNS[c]);

export class Messages {
  constructor(root) {
    scaleStory(root.parentElement);
    this.layer = new StoryLayer(root);
    this.display = false; this.away = false; this.current = 0; this.pages = [];
    this.windows = [0, 1].map(() => { const el = document.createElement('p'); el.className = 'message'; el.hidden = true; root.append(el); return { el, visible: false, color: 0xffd491, size: 24, spacing: 115, runs: [], box: [56, 320, 530], prompt: [1, 85, 608, 400] }; });
  }
  get window() { return this.windows[this.current]; }
  on(n) { return this.display && !this.away && this.windows[n].visible; }
  refresh() { this.windows.forEach((w, i) => { w.el.hidden = !this.on(i); }); this.layer.layout(); }
  get shown() { return this.display && this.windows.some(w => w.visible); }
  turn(on) { this.display = on; this.refresh(); }
  // Puts the windows out of sight to show the whole picture. The script does not notice.
  hide(away) { this.away = away; this.refresh(); }
  // The history, kept the way the program keeps it: up to 200 lines, with an empty one before each new page of text.
  // A page is a list of the pieces printed. The windows hold the same pieces, so both follow a change of language.
  record(run, more) { const { pages } = this; if (more && pages.length) pages.at(-1).push(run); else pages.push([run]); pages.splice(0, pages.length - 200); }
  get log() {
    const lines = []; for (const page of this.pages) { const text = page.map(r => r.text).join(''); if (text) lines.push(...(lines.length ? [''] : []), ...text.split('\n')); }
    return lines.slice(-200);
  }
  open(visible = true) { this.window.visible = visible; if (visible) this.display = true; this.refresh(); }
  place(x, y, width) { const w = this.window; w.box = [x, y, width || 640]; this.style(w); }
  style(w) {
    const [x, y, width] = w.box, s = w.el.style;
    // Japanese has three hand-broken lines. English and Spanish wrap to four.
    const size = w.size * (this.latin ? 21 : 22) / 24;
    const line = w.size * (this.latin ? 25.5 / 24 : w.spacing / 100);
    for (const [k, v] of Object.entries({ x, y, w: width, size, line })) s.setProperty(`--${k}`, v);
    s.color = `#${w.color.toString(16).padStart(6, '0')}`; // a window has one colour, also for the text already in it: this is how a speaker who falls silent turns grey
    if (!w.el.hidden) this.layer.layout();
  }
  clear(w = this.window) { w.runs = []; w.el.replaceChildren(); this.layer.layout(); }
  // `source` is where a piece comes from, { at, raw }: its place in the script and the Japanese there.
  add(w, text, source) { const run = { at: source?.at, raw: source?.raw, text: plain(text) }; w.runs.push(run); w.el.textContent += run.text; return run; }
  put(text, source) { const w = this.window, more = w.runs.length > 0; this.record(this.add(w, text, source), more); }
  // Says what is on screen and in the history again, in the language now chosen. Line breaks, and text from older saves, have no source and stay.
  retell(translate) {
    const runs = new Set([...this.pages.flat(), ...this.windows.flatMap(w => w.runs)]); for (const r of runs) if (r.raw !== undefined) r.text = plain(translate(r.raw, r.at));
    this.layer.typing = null; for (const w of this.windows) { w.el.textContent = w.runs.map(r => r.text).join(''); this.style(w); }
  }
  // Lay out the entire sentence before the first letter appears.
  print(raw, msPerLetter, done, source) {
    const text = plain(raw), w = this.window, layer = this.layer, previous = w.el.textContent.length;
    this.put(text, source);
    if (!msPerLetter || !text) { this.open(); done(); return () => {}; }
    layer.typing = w.el; layer.visible = previous; this.open();
    const start = now(); let stop;
    const step = () => {
      const n = Math.floor((now() - start) / msPerLetter);
      if (n >= text.length || !w.el.isConnected) return done();
      if (layer.visible !== previous + n) { layer.visible = previous + n; layer.draw(); }
      stop = after(16, step);
    };
    step();
    return () => { stop?.(); layer.typing = null; layer.draw(); };
  }
  save() { return { display: this.display, current: this.current, windows: this.windows.map(({ el, ...w }) => w) }; }
  restore(s) {
    this.display = s.display; this.current = s.current; this.layer.typing = null;
    s.windows.forEach((d, i) => { const w = this.windows[i], runs = d.runs; Object.assign(w, d, { runs: [] }); w.el.replaceChildren(); for (const r of runs) this.add(w, r.text, r); this.style(w); }); this.refresh();
    this.pages = this.windows.filter((w, i) => this.on(i) && w.runs.length).map(w => [...w.runs]); // a loaded game starts its history with the line on screen
  }
}
