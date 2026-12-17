// Loads the game's sprites and draws them. A sprite is a list of frames plus optional animations.
// Pictures with lettering are also redrawn, the same size: in English in assets/images/en, and the menus in Spanish in assets/images/es. Every version is loaded, so that changing the language changes the pictures on screen too.
// The data names the game's own PNG files; the player shows them as lossless WebP, made by tools/pack_images.py.
export const picture = (file, folder = '') => `assets/images/${folder}${encodeURIComponent(file.replace(/\.png$/i, '.webp'))}`;
export class Art {
  constructor(list, redrawn = {}) { this.list = list; this.redrawn = new Map(Object.entries(redrawn).map(([tongue, files]) => [tongue, new Set(files)])); this.tongue = 'ja'; this.loading = new Map(); }
  static key(file) { return file.split(/[\\/]/).pop().replace(/\.[^.]*$/, '').toUpperCase(); }
  // The folder of the version a language shows: its own lettering, else the English, else the original.
  folder(src, tongue = this.tongue) { const own = tongue === 'ja' ? null : [tongue, 'en'].find(t => this.redrawn.get(t)?.has(src)); return own ? `${own}/` : ''; }
  load(file) {
    const name = Art.key(file); let job = this.loading.get(name);
    if (!job) {
      const info = this.list[name]; if (!info) return Promise.reject(new Error(`No picture named ${file}`));
      job = Promise.all(info.f.map(async ([src, w, h, x, y]) => {
        const get = async from => { const img = new Image(); img.src = picture(src, from); await img.decode(); return [from, { img, w, h, x, y }]; };
        return new Map(await Promise.all([...new Set(['', ...[...this.redrawn.keys()].map(t => this.folder(src, t))])].map(get)));
      })).then(versions => { const art = this, shown = {}; return { name, anims: info.a, get frames() { return shown[art.tongue] ??= versions.map((v, n) => v.get(art.folder(info.f[n][0]))); } }; });
      this.loading.set(name, job); job.catch(() => this.loading.delete(name));
      if (this.loading.size > 220) this.loading.delete(this.loading.keys().next().value);
    } else { this.loading.delete(name); this.loading.set(name, job); } // keep recently used ones
    return job;
  }
}

// Multiplies a picture by a colour, as the console's sprite tint does. 1 leaves a channel alone; up to 2.5 brightens it.
const shaded = new WeakMap();
export function shade({ img, w, h }, tint) {
  if (tint.every(v => Math.abs(v - 1) < 0.004)) return img;
  const small = w * h < 40000, key = small && tint.map(v => Math.round(v * 60)).join(), kept = small && (shaded.get(img) ?? shaded.set(img, new Map()).get(img)), old = kept && kept.get(key); if (old) return old;
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  if (tint.some(v => v > 1)) { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] *= tint[k]; x.putImageData(d, 0, 0); }
  else { x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${tint.map(v => v * 255).join(' ')})`; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0); }
  if (kept) { if (kept.size > 60) kept.clear(); kept.set(key, c); } return c;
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
