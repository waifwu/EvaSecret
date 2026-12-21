// Music, effects and voices, played from the original files with their own loop points.
// The program counts loudness in percent of 96 decibels: 100 is full, each 10 less is 9.6 dB quieter. This gives the matching level.
export const fromPercent = p => (p ? 10 ** (-2.4 * (1 - p / 100)) : 0);
const LEVELS = { music: fromPercent(80), effects: fromPercent(90), voice: fromPercent(90) }; // the game's own starting mix
// The files under assets/sound that the script's numbers name. A number with ! is one of the system's own sounds.
export const musicFile = n => `BGM/bgm_${String(parseInt(n, 10)).padStart(2, '0')}.adx`;
export const effectFile = n => { const id = String(parseInt(n.replace('!', ''), 10)).padStart(2, '0'); return n.startsWith('!') ? `SYS_SE/sys_se_${id}.adx` : `ENV_SE/sse${id}.adx`; };
export const voiceFile = clip => `VOICE/${clip}.adx`;

export class Sound {
  // Voices and the scene's effects have an audio context of their own, which stands still in a pause. Music and the menus' sounds play on.
  constructor(levels = {}) {
    this.scene = new AudioContext(); this.steady = new AudioContext(); this.playing = new Map(); this.clips = new Map(); this.jobs = new Map(); this.next = 0; this.level = { ...LEVELS, ...levels }; this.bus = {}; this.held = {};
    for (const [k, ctx] of [['voice', this.scene], ['effects', this.scene], ['music', this.steady], ['menu', this.steady]]) { this.bus[k] = ctx.createGain(); this.bus[k].connect(ctx.destination); }
    for (const k in LEVELS) this.volume(k, this.level[k]);
    this.worker = new Worker(new URL('./adx-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { const job = this.jobs.get(data.id); this.jobs.delete(data.id); data.error ? job.reject(new Error(data.error)) : job.resolve(data.sound); };
  }
  volume(kind, level) { this.level[kind] = level; for (const k of kind === 'effects' ? ['effects', 'menu'] : [kind]) this.bus[k].gain.value = level * level; } // squared, so equal steps sound equal
  // Holds nest: a part plays again only once everything that held it has let go (the pause menu, the question before skipping, a hidden page, a film).
  hold(on, part = 'scene') { const n = this.held[part] = Math.max(0, (this.held[part] ?? 0) + (on ? 1 : -1)); if (n === (on ? 1 : 0)) (on ? this[part].suspend() : this[part].resume()).catch(e => console.warn(e.message)); }
  clip(path) {
    let c = this.clips.get(path); if (c) { this.clips.delete(path); this.clips.set(path, c); return c; }
    c = (async () => {
      const r = await fetch(`assets/sound/${path}`); if (!r.ok) throw new Error(`Sound ${path} is missing`); const buffer = await r.arrayBuffer(), id = this.next++;
      const s = await new Promise((resolve, reject) => { this.jobs.set(id, { resolve, reject }); this.worker.postMessage({ id, buffer }, [buffer]); });
      const b = new AudioBuffer({ numberOfChannels: s.channels.length, length: s.channels[0].length, sampleRate: s.rate }); s.channels.forEach((d, i) => b.copyToChannel(d, i)); return { buffer: b, loop: s.loop };
    })();
    this.clips.set(path, c); c.catch(() => this.clips.delete(path)); if (this.clips.size > 24) this.clips.delete(this.clips.keys().next().value); return c;
  }
  // `slot` names what this replaces: 'music', 'voice', or an effect channel. 'seui' is the menus' channel. `onPlay(kind, path)` hears of each.
  play(kind, slot, path) {
    this.onPlay?.(kind, path); this.stop(slot); const p = { path }; p.ended = new Promise(r => { p.finish = r; }); this.playing.set(slot, p);
    const over = () => { p.finish(); if (this.playing.get(slot) === p) this.playing.delete(slot); }, bus = this.bus[slot === 'seui' ? 'menu' : kind];
    this.clip(path).then(({ buffer, loop }) => {
      if (p.stopped) return; const src = p.src = bus.context.createBufferSource(); src.buffer = buffer;
      if (loop) { src.loop = true; src.loopStart = loop[0] / buffer.sampleRate; src.loopEnd = loop[1] / buffer.sampleRate; p.looped = true; if (kind !== 'music') p.finish(); }
      p.gain = bus.context.createGain(); src.connect(p.gain).connect(bus); src.onended = over; src.start();
    }).catch(e => { console.warn(e.message); over(); });
    return p;
  }
  stop(slot, fade = 0) {
    const p = this.playing.get(slot); if (!p) return; this.playing.delete(slot); p.stopped = true; p.finish(); if (!p.src) return; const t = p.src.context.currentTime;
    if (fade) { p.gain.gain.setValueAtTime(1, t); p.gain.gain.linearRampToValueAtTime(0, t + fade / 1000); p.src.stop(t + fade / 1000); } else p.src.stop();
  }
  ended(slot) { return this.playing.get(slot)?.ended ?? Promise.resolve(); }
  music(n) { const path = musicFile(n); if (this.playing.get('music')?.path !== path) this.play('music', 'music', path); }
  effect(channel, n) { return this.play('effects', `se${channel}`, effectFile(n)); }
  click(n) { this.effect('ui', `!${n}`); }
  silence() { for (const slot of [...this.playing.keys()]) this.stop(slot); }
  // Ends what a pause was holding, when another game or the title follows instead of the rest of the scene.
  cut() { for (const [slot, p] of [...this.playing]) if (p.src ? p.src.context === this.scene : !['music', 'seui'].includes(slot)) this.stop(slot); }
  save() { return { music: this.playing.get('music')?.path ?? null, loops: [...this.playing].filter(([s, p]) => s.startsWith('se') && p.looped).map(([s, p]) => [s, p.path]) }; }
  restore(s) { this.silence(); if (s.music) this.play('music', 'music', s.music); for (const [slot, path] of s.loops) this.play('effects', slot, path); }
}
