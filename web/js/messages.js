// The two message windows. Text is real page text, so it can be selected, read aloud or translated.
import { StoryLayer, scaleStory } from './story-text.js';
// The script writes a few signs with codes of its own, which other fonts would show as "kilo" or "metre".
const SIGNS = { '㌔': 'S²', '㍉': 'N²', '㌢': '‼', '㍍': '♥', '㌍': '⁉' }, plain = t => t.replace(/[㌔㍉㌢㍍㌍]/g, c => SIGNS[c]);

export class Messages {
  constructor(root) {
    scaleStory(root.parentElement);
    this.layer = new StoryLayer(root);
    this.display = false; this.away = false; this.current = 0; this.log = [];
    this.windows = [0, 1].map(() => { const el = document.createElement('p'); el.className = 'message'; el.hidden = true; root.append(el); return { el, visible: false, color: 0xffd491, size: 24, spacing: 115, runs: [], box: [56, 320, 530], prompt: [1, 85, 608, 400] }; });
  }
  get window() { return this.windows[this.current]; }
  on(n) { return this.display && !this.away && this.windows[n].visible; }
  refresh() { this.windows.forEach((w, i) => { w.el.hidden = !this.on(i); }); this.layer.layout(); this.onchange?.(this.display && this.windows.some(w => w.visible)); }
  turn(on) { this.display = on; this.refresh(); }
  // Puts the windows out of sight to show the whole picture. The script does not notice.
  hide(away) { this.away = away; this.refresh(); }
  // The history, kept the way the program keeps it: up to 200 lines, with an empty one before each new page of text.
  record(text, more) {
    const { log } = this, [first, ...rest] = text.split('\n'); if (more && log.length) log[log.length - 1] += first; else log.push(...(log.length ? [''] : []), first);
    log.push(...rest); log.splice(0, log.length - 200);
  }
  open(visible = true) { this.window.visible = visible; if (visible) this.display = true; this.refresh(); }
  place(x, y, width) { const w = this.window; w.box = [x, y, width || 640]; this.style(w); }
  style(w) {
    const [x, y, width] = w.box, s = w.el.style;
    // Japanese has three hand-broken lines. English wraps to four.
    const size = w.size * (this.english ? 21 : 22) / 24;
    const line = w.size * (this.english ? 25.5 / 24 : w.spacing / 100);
    for (const [k, v] of Object.entries({ x, y, w: width, size, line })) s.setProperty(`--${k}`, v);
    s.color = `#${w.color.toString(16).padStart(6, '0')}`; // a window has one colour, also for the text already in it: this is how a speaker who falls silent turns grey
    if (!w.el.hidden) this.layer.layout();
  }
  clear(w = this.window) { w.runs = []; w.el.replaceChildren(); this.layer.layout(); }
  add(w, raw) {
    const text = plain(raw), last = w.runs.at(-1); if (last) last.text += text; else w.runs.push({ text });
    w.el.textContent += text;
  }
  // Lay out the entire sentence before the first letter appears.
  print(raw, msPerLetter, done) {
    const text = plain(raw), w = this.window, layer = this.layer, previous = w.el.textContent.length;
    this.record(text, w.runs.length > 0); this.add(w, text);
    if (!msPerLetter || !text) { this.open(); done(); return () => {}; }
    layer.typing = w.el; layer.visible = previous; this.open();
    const start = performance.now(); let timer;
    const step = () => {
      const n = Math.floor((performance.now() - start) / msPerLetter);
      if (n >= text.length || !w.el.isConnected) return done();
      if (layer.visible !== previous + n) { layer.visible = previous + n; layer.draw(); }
      timer = setTimeout(step, 16);
    };
    step();
    return () => { clearTimeout(timer); layer.typing = null; layer.draw(); };
  }
  save() { return { display: this.display, current: this.current, windows: this.windows.map(({ el, ...w }) => w) }; }
  restore(s) {
    this.display = s.display; this.current = s.current; this.layer.typing = null;
    s.windows.forEach((d, i) => { const w = this.windows[i], runs = d.runs; Object.assign(w, d, { runs: [] }); w.el.replaceChildren(); for (const r of runs) this.add(w, r.text); this.style(w); }); this.refresh();
    this.log = []; for (const w of this.windows) if (this.on(this.windows.indexOf(w)) && w.runs.length) this.record(w.runs.map(r => r.text).join(''), false); // a loaded game starts its history with the line on screen
  }
}
