// The two message windows. Text is real page text, so it can be selected, read aloud or translated.
const highlights = globalThis.CSS?.highlights;
// The script writes a few signs with codes of its own, which other fonts would show as "kilo" or "metre".
const SIGNS = { '㌔': 'S²', '㍉': 'N²', '㌢': '‼', '㍍': '♥', '㌍': '⁉' }, plain = t => t.replace(/[㌔㍉㌢㍍㌍]/g, c => SIGNS[c]);

export class Messages {
  constructor(root) {
    this.display = false; this.away = false; this.current = 0; this.log = [];
    this.windows = [0, 1].map(() => { const el = document.createElement('p'); el.className = 'message'; el.hidden = true; root.append(el); return { el, visible: false, color: 0xffd491, size: 24, spacing: 115, runs: [], box: [56, 320, 530], prompt: [1, 85, 608, 400] }; });
  }
  get window() { return this.windows[this.current]; }
  on(n) { return this.display && !this.away && this.windows[n].visible; }
  refresh() { this.windows.forEach((w, i) => { w.el.hidden = !this.on(i); }); this.onchange?.(this.display && this.windows.some(w => w.visible)); }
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
    const [x, y, width] = w.box, [size, line] = this.english ? [w.size * 20.5 / 24, w.size * 23 / 24] : [w.size * 24 / 26, w.size * 24 / 26 * w.spacing / 100], s = w.el.style; // English: four lines where the original has three
    for (const [k, v] of Object.entries({ x, y, w: width, size, line })) s.setProperty(`--${k}`, v);
    s.color = `#${w.color.toString(16).padStart(6, '0')}`; // a window has one colour, also for the text already in it: this is how a speaker who falls silent turns grey
  }
  clear(w = this.window) { w.runs = []; w.el.replaceChildren(); }
  add(w, raw) {
    const text = plain(raw), last = w.runs.at(-1); if (last) last.text += text; else w.runs.push({ text });
    const span = document.createElement('span'); span.textContent = text; w.el.append(span); return span;
  }
  // Puts the whole line on the page at once and uncovers it letter by letter, so translators see full sentences.
  print(raw, msPerLetter, done) {
    const text = plain(raw), w = this.window; this.record(text, w.runs.length > 0); this.open(); const node = this.add(w, text).firstChild;
    if (!highlights || !msPerLetter || !node) { done(); return () => {}; }
    const range = new Range(), start = performance.now(), end = () => { clearTimeout(timer); highlights.delete('unread'); }; let timer;
    const step = () => {
      const n = Math.floor((performance.now() - start) / msPerLetter); if (n >= text.length || !node.isConnected) return done();
      range.setStart(node, n); range.setEnd(node, node.length); highlights.set('unread', new Highlight(range)); timer = setTimeout(step, 16);
    };
    step(); return end;
  }
  save() { return { display: this.display, current: this.current, windows: this.windows.map(({ el, ...w }) => w) }; }
  restore(s) {
    this.display = s.display; this.current = s.current; highlights?.delete('unread');
    s.windows.forEach((d, i) => { const w = this.windows[i], runs = d.runs; Object.assign(w, d, { runs: [] }); w.el.replaceChildren(); for (const r of runs) this.add(w, r.text); this.style(w); }); this.refresh();
    this.log = []; for (const w of this.windows) if (this.on(this.windows.indexOf(w)) && w.runs.length) this.record(w.runs.map(r => r.text).join(''), false); // a loaded game starts its history with the line on screen
  }
}
