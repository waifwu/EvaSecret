// Loads the game's sprites and draws them. A sprite is a list of frames plus optional animations.
// Pictures with lettering are also redrawn, the same size: in English in images/en, and the menus in Spanish in images/es. Every version is loaded, so that changing the language changes the pictures on screen too.
// The data names the game's own PNG files; the player shows them as WebP, made by tools/pack_images.py, at twice the game's size, as
// tools/upscale.py makes them: in assets/2x, the only pictures the site has. Everything is painted at SCALE device pixels to a game pixel.
// Positions and sizes stay in game pixels: a frame's w and h, never its picture's own size, are what it is drawn at.
export const SCALE = 2;
export const picture = (file, folder = '') => `assets/2x/images/${folder}${encodeURIComponent(file.replace(/\.png$/i, '.webp'))}`;
export async function decoded(file, folder) { const img = new Image(); img.src = picture(file, folder); await img.decode(); return img; }
// The pictures loaded are kept while they hold fewer than KEEP pixels (at 2x, about 40 full-screen ones) and fewer than 220 sprites, the
// least recently used going first: enough for a scene and those prefetch.js loads ahead of it.
const KEEP = 48e6;
export class Art {
  constructor(list, redrawn = {}) { this.list = list; this.redrawn = new Map(Object.entries(redrawn).map(([tongue, files]) => [tongue, new Set(files)])); this.tongue = 'ja'; this.loading = new Map(); this.weight = new Map(); this.held = 0; }
  static key(file) { return file.split(/[\\/]/).pop().replace(/\.[^.]*$/, '').toUpperCase(); }
  // The folder of the version a language shows: its own lettering, else the English, else the original.
  folder(src, tongue = this.tongue) { const own = tongue === 'ja' ? null : [tongue, 'en'].find(t => this.redrawn.get(t)?.has(src)); return own ? `${own}/` : ''; }
  load(file) {
    const name = Art.key(file); let job = this.loading.get(name);
    if (!job) {
      const info = this.list[name]; if (!info) return Promise.reject(new Error(`No picture named ${file}`));
      job = Promise.all(info.f.map(async ([src, w, h, x, y]) => {
        if (!src) return new Map([['', { img: new Image(), w, h, x, y }]]); // a blank frame, with nothing to draw
        const get = async from => [from, { img: await decoded(src, from), w, h, x, y }];
        return new Map(await Promise.all([...new Set(['', ...[...this.redrawn.keys()].map(t => this.folder(src, t))])].map(get)));
      })).then(versions => {
        const art = this, shown = {}, pixels = versions.reduce((a, v) => a + [...v.values()].reduce((b, f) => b + f.img.naturalWidth * f.img.naturalHeight, 0), 0);
        if (this.loading.get(name) === job) { this.weight.set(name, pixels); this.held += pixels; this.trim(); }
        return { name, anims: info.a, get frames() { return shown[art.tongue] ??= versions.map((v, n) => v.get(art.folder(info.f[n][0]))); } };
      });
      this.loading.set(name, job); job.catch(() => { if (this.loading.get(name) === job) this.forget(name); }); this.trim();
    } else { this.loading.delete(name); this.loading.set(name, job); } // keep recently used ones
    return job;
  }
  forget(name) { this.loading.delete(name); this.held -= this.weight.get(name) ?? 0; this.weight.delete(name); }
  trim() { for (const name of this.loading.keys()) { if (this.loading.size <= 1 || (this.held <= KEEP && this.loading.size <= 220)) return; this.forget(name); } }
}

// Multiplies a picture by a colour, as the console's sprite tint does. 1 leaves a channel alone; up to 2.5 brightens it. The answer is to be
// drawn at once and not kept: small pictures keep every tint they have had, but large ones, whose tint may change with every frame, share
// the few canvases of `large`.
const shaded = new WeakMap(), large = [], LARGE = 4; // the one used last comes first
export function shade({ img, w, h }, tint) {
  if (tint.every(v => Math.abs(v - 1) < 0.004)) return img;
  if (w * h >= 40000) return shadeLarge(img, tint);
  const key = tint.map(v => Math.round(v * 60)).join(), kept = shaded.get(img) ?? shaded.set(img, new Map()).get(img), old = kept.get(key); if (old) return old;
  const c = tinted(blank(img), img, tint); if (kept.size > 60) kept.clear(); kept.set(key, c); return c;
}
const blank = img => new OffscreenCanvas(img.naturalWidth, img.naturalHeight); // at the picture's own size: it is drawn at the frame's
// A picture tinted as it was last time is there already. One whose tint changes takes its own canvas again, else the one of its size that
// has waited longest.
function shadeLarge(img, tint) {
  const key = tint.join(); let at = large.findIndex(s => s.img === img);
  if (at < 0 && large.length >= LARGE) { at = large.findLastIndex(({ c }) => c.width === img.naturalWidth && c.height === img.naturalHeight); if (at < 0) large.pop(); }
  const s = at < 0 ? { c: blank(img) } : large.splice(at, 1)[0]; large.unshift(s);
  if (s.img !== img || s.key !== key) { tinted(s.c, img, tint); Object.assign(s, { img, key }); } return s.c;
}
function tinted(c, img, tint) {
  const { width: W, height: H } = c, x = c.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(img, 0, 0);
  if (tint.some(v => v > 1)) { const d = x.getImageData(0, 0, W, H), p = d.data; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] *= tint[k]; x.putImageData(d, 0, 0); }
  else { x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${tint.map(v => v * 255).join(' ')})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0); }
  return c;
}

// Plays one animation of a sprite. Times in the data count 60ths of a second.
export class Reel {
  constructor(sprite, index = 0) {
    this.sprite = sprite; this.ops = sprite.anims?.[index] ?? null; this.frame = this.ops ? 0 : Math.min(index, sprite.frames.length - 1);
    this.rgba = [255, 255, 255, 255]; this.scale = [1, 1]; this.pc = 0; this.left = 0; this.from = 0; this.repeats = []; this.hidden = false; this.advance(0);
  }
  advance(ticks) {
    for (let guard = 0; this.ops && guard < 500; guard++) {
      if (this.left > 0) {
        const n = Math.min(ticks, this.left); this.left -= n; ticks -= n; this.tween?.(1 - this.left / this.time);
        if (this.left > 0) return; this.tween = null;
      }
      const op = this.ops[this.pc++]; if (!op || op[0] === 0) { this.ops = null; return; }
      const run = (time, tween) => { this.time = this.left = time; this.tween = tween; if (!time) { tween?.(1); this.tween = null; } };
      const mix = (key, to) => { const a = [...this[key]]; return t => { this[key] = a.map((v, i) => v + (to[i] - v) * t); }; };
      if (op[0] === 3) { this.frame = op[2]; run(op[1]); }
      else if (op[0] === 9) run(op[5], mix('rgba', op.slice(1, 5)));
      else if (op[0] === 8) run(op[2], mix('rgba', [...this.rgba.slice(0, 3), op[1]]));
      else if (op[0] === 7) run(op[3], mix('scale', [op[1] / 1000, op[2] / 1000]));
      else if (op[0] === 11 || op[0] === 12) { this.hidden = op[0] === 12; run(1); } // some animations set themselves up out of sight
      else if (op[0] === 1) this.from = this.pc;
      else if (op[0] === 2) this.pc = this.from;
      else if (op[0] === 4) this.repeats.push([this.pc, op[1]]);
      else if (op[0] === 5) { const r = this.repeats.at(-1); if (r && --r[1] > 0) this.pc = r[0]; else this.repeats.pop(); }
    }
  }
  draw(ctx, x, y, { alpha = 1, sx = 1, sy = 1, tint = [1, 1, 1] } = {}) {
    const f = this.sprite.frames[this.frame]; if (!f || this.hidden) return;
    const a = this.rgba[3]; sx *= this.scale[0]; sy *= this.scale[1];
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * a / 255));
    ctx.drawImage(shade(f, tint.map((v, i) => v * this.rgba[i] / 255)), x + f.x * sx, y + f.y * sy, f.w * sx, f.h * sy); ctx.globalAlpha = 1;
  }
}
