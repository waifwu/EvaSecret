// The picture: numbered sprite layers with cross-fades, moves, cinema bars and screen shake.
import { Reel, SCALE } from './art.js';
import { now } from './clock.js';
export const WIDTH = 640, HEIGHT = 448, TICK = 1000 / 60;
const clamp = v => Math.max(0, Math.min(1, v));
const BARS = 40 * TICK; // how long the cinema bars take to slide in or out
const FRAMES = [80, 81]; // the layers that hold the message windows' frames (clear())
// "gd\sys\w_slct.spd;C6" is animation or frame 6 of W_SLCT; "<SPD:1>;A0" is whatever was preloaded as number 1, in `preset`.
export const parse = (file, preset) => { const [name, part] = file.split(';'), slot = /^<SPD:(\d+)>$/i.exec(name); return { file: slot ? preset.get(+slot[1]) : name, index: part ? parseInt(part.slice(1), 10) || 0 : 0 }; };

export class Stage {
  // `windowOn(n)` tells whether message window n is on screen; some layers only show with their window.
  constructor(canvas, art, windowOn) {
    canvas.width = WIDTH * SCALE; canvas.height = HEIGHT * SCALE; // positions stay in game pixels (art.js)
    Object.assign(this, { canvas, art, windowOn, ctx: canvas.getContext('2d', { alpha: false }), preset: new Map(), last: now() }); this.clear();
    const loop = real => { this.draw(now(real)); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  // The script ties layers to windows once, when the game starts, so those ties outlive a reset: the frames of the two windows (80 and 81,
  // MSG_WINDOW_ON and MSG_WINDOW2_ON) and the faces beside them (82 and 83). It draws the frames then too, and only a few scenes draw them
  // again, so the frames stay as well, as they do on the console when the game goes back to the title.
  clear() {
    const ties = [...this.layers?.values() ?? []].filter(l => l.bind); this.layers = new Map();
    for (const { n, bind, now: pic, x, y, effect } of ties) Object.assign(this.layer(n), { bind }, FRAMES.includes(n) && { now: pic, x, y, effect });
    this.effects ??= new Map(); this.prompt = null; this.bars = { on: false, start: -Infinity }; this.shaking = null; this.console?.clear();
  }
  layer(n) { let l = this.layers.get(n); if (!l) this.layers.set(n, l = { n, now: null, old: null, x: 0, y: 0, effect: 100, bind: null }); return l; }
  parse(file) { return parse(file, this.preset); }
  time(effect) { const e = this.effects.get(effect); return e && e.type ? Math.trunc(e.ms * 0.06) * TICK : 0; }

  // Both return how long the change takes, in ms; 0 means it is already done. `onShow(file)` hears of each picture the script shows.
  async show(n, file, x, y, effect, still = () => true) {
    const want = this.parse(file); this.onShow?.(want.file); const sprite = await this.art.load(want.file); if (!still()) return 0;
    const l = this.layer(n); l.x = x ?? l.x; l.y = y ?? l.y; l.effect = effect ?? l.effect;
    const key = `${sprite.name};${want.index}`; if (l.now?.key === key && l.now.x === l.x && l.now.y === l.y) { if (sprite.anims) l.now.reel = new Reel(sprite, want.index); return 0; } // the same picture again plays its animation from the start
    return this.change(l, { key, file, reel: new Reel(sprite, want.index), x: l.x, y: l.y, sx: 1, sy: 1 });
  }
  hide(n, effect) { const l = this.layers.get(n); if (!l?.now) return 0; l.effect = effect ?? l.effect; return this.change(l, null); }
  change(l, pic) {
    const ms = this.time(l.effect); l.old = ms ? l.now : null; l.now = pic; l.move = null; l.fade = ms ? { start: now(), ms } : null; return ms;
  }
  move(n, to, ms) {
    const l = this.layer(n), p = l.now; l.x = to.x ?? l.x; l.y = to.y ?? l.y; if (!p) return 0;
    const f = p.reel.sprite.frames[0], end = { x: l.x, y: l.y, sx: to.w === undefined ? p.sx : to.percent ? to.w / 100 : to.w / f.w, sy: to.h === undefined ? p.sy : to.percent ? to.h / 100 : to.h / f.h };
    l.move = { from: { x: p.x, y: p.y, sx: p.sx, sy: p.sy }, end, start: now(), ms }; return ms;
  }
  // The cinema bars. Taking them away when there are none does nothing.
  slide(on) { if (on || this.bars.on) this.bars = { on, start: this.calm ? -Infinity : now() }; }
  get sliding() { return Math.max(0, this.bars.start + BARS - now()); }
  // Two black strips, twice as wide as the screen, pass in opposite directions. Each is soft at the end next to the uncovered picture.
  drawBars(ctx, time) {
    const { on, start } = this.bars, t = clamp((time - start) / BARS); if (!on && t === 1) return;
    const strip = (x, y, solid) => { const g = ctx.createLinearGradient(x + (solid ? 1280 : 0), 0, x + (solid ? 0 : 1280), 0); g.addColorStop(0, 'rgb(0 0 0 / 0)'); g.addColorStop(0.5, '#000'); ctx.fillStyle = g; ctx.fillRect(x, y, 1280, 32); };
    if (on) { strip(1280 * (t - 1), 0, true); strip(640 - 1280 * t, HEIGHT - 32, false); } else { strip(1280 * t - 640, 0, false); strip(-1280 * t, HEIGHT - 32, true); }
  }
  finish() { this.bars.start = -Infinity; for (const l of this.layers.values()) { l.old = l.fade = null; if (l.move && l.now) Object.assign(l.now, l.move.end); l.move = null; } this.shaking = null; }

  draw(time) {
    const { ctx } = this, ticks = Math.max(0, Math.min((time - this.last) / TICK, 30)); this.last = time;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const s = this.shaking;
    if (s) {
      const t = time - s.start, left = 1 - t / (s.period * s.count);
      if (left <= 0) this.shaking = null; else { const d = s.size * left * Math.sin(2 * Math.PI * t / s.period); ctx.translate(Math.cos(s.angle) * d, Math.sin(s.angle) * d); }
    }
    // The program's own screens lie between the script's layers: above the pictures, below message windows and the save screen's backdrop.
    let front = false; const between = () => { if (!front) this.console?.frame(ctx, ticks); front = true; };
    for (const l of [...this.layers.values()].sort((a, b) => a.n - b.n)) {
      if (l.n >= 58) between();
      l.now?.reel.advance(ticks); l.old?.reel.advance(ticks);
      if (l.move && l.now) { const t = l.move.ms ? clamp((time - l.move.start) / l.move.ms) : 1; for (const k of ['x', 'y', 'sx', 'sy']) l.now[k] = l.move.from[k] + (l.move.end[k] - l.move.from[k]) * t; if (t === 1) l.move = null; }
      let into = 1, out = 0;
      if (l.fade) { const t = clamp((time - l.fade.start) / l.fade.ms), bump = 0.3 * Math.sin(Math.PI * t); into = clamp(t + bump); out = clamp(1 - t + bump); if (t === 1) { l.fade = l.old = null; } }
      if (l.bind && l.bind.on && !this.windowOn(l.bind.window)) continue;
      const p = l.now, o = l.old;
      if (o && out) o.reel.draw(ctx, o.x, o.y, { alpha: out, sx: o.sx, sy: o.sy });
      if (p) p.reel.draw(ctx, p.x, p.y, { alpha: into, sx: p.sx, sy: p.sy });
    }
    between(); this.drawBars(ctx, time);
    if (this.prompt?.reel && !this.prompt.away) { if (!this.calm) this.prompt.reel.advance(ticks); this.prompt.reel.draw(ctx, this.prompt.x, this.prompt.y); }
  }
  thumbnail() { const c = document.createElement('canvas'); c.width = 160; c.height = 112; c.getContext('2d').drawImage(this.canvas, 0, 0, 160, 112); return c.toDataURL('image/jpeg', 0.7); }
  save() {
    return { bars: this.bars.on, effects: [...this.effects], preset: [...this.preset], layers: [...this.layers.values()].map(l => { const p = l.now && { ...l.now, ...l.move?.end }; return { n: l.n, x: l.x, y: l.y, effect: l.effect, bind: l.bind, pic: p && { file: p.file, x: p.x, y: p.y, sx: p.sx, sy: p.sy } }; }) };
  }
  async restore(s) { this.clear(); this.effects = new Map(s.effects); this.preset = new Map(s.preset); this.bars = { on: s.bars, start: -Infinity }; await this.lay(s.layers); }
  // Saved layers, put back as they were.
  async lay(layers) {
    const pics = await Promise.all(layers.map(async ({ pic }) => { if (!pic) return null; const w = this.parse(pic.file), sprite = await this.art.load(w.file); return { ...pic, key: `${sprite.name};${w.index}`, reel: new Reel(sprite, w.index) }; }));
    layers.forEach((l, i) => this.layers.set(l.n, { n: l.n, x: l.x, y: l.y, effect: l.effect, bind: l.bind, now: pics[i], old: null }));
  }
  // The window frames as they are now, saved, to put back with lay() when a scene is read again.
  frames() { return this.save().layers.filter(l => FRAMES.includes(l.n)); }
}
