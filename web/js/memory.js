// What the player has read and seen, kept in this browser across every game, whether saved or not: one bit for each line, word and
// movie of the script (flow.js lists them, in its order), the scenes played and the answers chosen. The flowchart (screens.js) also
// needs the state each scene started in, to play it again as it was; that is larger, so it goes to IndexedDB.
const STORE = 'soe.', DB = 'soe', SCENES = 'scenes';
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(STORE + key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(STORE + key, JSON.stringify(value)); } catch (e) { console.warn(e.message); } };
const toText = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromText = (text, length) => { const out = new Uint8Array(length); try { const s = atob(text); for (let i = 0; i < Math.min(s.length, length); i++) out[i] = s.charCodeAt(i); } catch {} return out; };

export class Memory {
  // `lines` are the places that can be read, in order (flow.js).
  constructor(lines) {
    this.lines = lines; const kept = read('read', null), size = Math.ceil(lines.length / 8);
    this.bits = kept?.n === lines.length ? fromText(kept.bits, size) : new Uint8Array(size); // a different script would make other places of these bits
    this.scenes = new Set(read('scenes', [])); this.picks = read('picks', {});
  }
  index(at) { const { lines } = this; let lo = 0, hi = lines.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (lines[m] === at) return m; if (lines[m] < at) lo = m + 1; else hi = m - 1; } return -1; }
  // Whether the line, word or movie at this place of the script has been read before; a place that is none of those counts as read.
  has(at) { const i = this.index(at); return i < 0 || !!(this.bits[i >> 3] & (1 << (i & 7))); }
  mark(at) { const i = this.index(at); if (i < 0 || this.bits[i >> 3] & (1 << (i & 7))) return; this.bits[i >> 3] |= 1 << (i & 7); this.later(); }
  // The bits are written at most twice a second, and when the page goes.
  later() { if (this.timer) return; this.timer = setTimeout(() => this.flush(), 500); }
  flush() { clearTimeout(this.timer); this.timer = null; write('read', { n: this.lines.length, bits: toText(this.bits) }); }

  // A scene has been played: its card, and the state the game was in when it started (`start`, see Game.enter).
  visit(card, start) { if (!this.scenes.has(card)) { this.scenes.add(card); write('scenes', [...this.scenes]); } return this.put(card, start); }
  // An answer to the choice at this place.
  pick(at, i) { const list = (this.picks[at] ??= []); if (!list.includes(i)) { list.push(i); write('picks', this.picks); } }
  picked(at) { return this.picks[at] ?? []; }

  // ---- The state each scene started in, by card.
  db() {
    return (this.open ??= new Promise((done, fail) => {
      if (typeof indexedDB === 'undefined') { fail(new Error('No IndexedDB')); return; }
      const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(SCENES); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
    }));
  }
  async put(card, start) { try { const db = await this.db(); await new Promise((done, fail) => { const t = db.transaction(SCENES, 'readwrite'); t.objectStore(SCENES).put(start, card); t.oncomplete = done; t.onerror = t.onabort = () => fail(t.error ?? new Error('the write was cut short')); }); } catch (e) { console.warn(`The start of scene ${card} was not kept: ${e.message}`); } }
  async get(card) { try { const db = await this.db(); return await new Promise((done, fail) => { const r = db.transaction(SCENES).objectStore(SCENES).get(card); r.onsuccess = () => done(r.result ?? null); r.onerror = () => fail(r.error); }); } catch (e) { console.warn(e.message); return null; } }
}
