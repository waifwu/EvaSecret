// Loads what the script will ask for next while the player reads or chooses: the pictures, voices, effects and music of
// what comes, nearest first, as lookahead.js names them. A window of them is kept loading, two at a time, through the
// game's own loaders (Art.load and Sound.clip), so that the scene finds them decoded in the caches it reads.
// The window is worked out again each time the game waits for the player and once the player has answered, and elsewhere
// once the script has given half as many commands as the last look ahead got through. It moves on each time the scene
// shows a picture or plays a sound it holds. Videos are left to the video element, which streams them.
import { lookAhead, needKey } from './lookahead.js';

// How many of each the window holds, well inside the caches: Art keeps about 40 full-screen pictures' worth at 2x, Sound 24 decoded sounds.
export const AHEAD = { picture: 12, voice: 4, effects: 3, music: 2 };
const AT_ONCE = 2;

export class Prefetcher {
  // `data` is what lookAhead needs; `load` has a loader for each kind of need. `wanted(need)` may pass one over, such as voices while they are skipped.
  constructor(data, load, wanted = () => true) {
    Object.assign(this, { data, load, wanted, needs: [], at: new Map(), from: 0, queue: [], running: 0, gen: 0, next: null, walking: null, last: null, passed: 0, reach: 0, failed: [], busy: 0, longest: 0 });
  }
  /**
   * The script stands in `vm`'s command whose arguments are `raw`, or with none before its next step. `asks`: the player decides
   * there, or has just decided; otherwise it is called at every command. `more()` gives the rest of where the story stands: a copy
   * of the variables (`vars`), the choices offered (`items`) and the preloaded pictures (`preset`). Answers the look ahead, if any.
   */
  ahead(vm, raw, asks, more) {
    const { last } = this, here = { vm, steps: vm.steps, from: raw ? vm.at : vm.pc, raw: !!raw };
    if (vm.stopped) return;
    if (last?.vm === vm) {
      if (!asks) this.passed++;
      if (last.steps === here.steps && last.from === here.from && last.raw === here.raw || !asks && this.passed < this.reach / 2) return; // looked from here already, or not due
    }
    Object.assign(this, { last: here, passed: 0 });
    this.next = { pc: raw ? vm.at : vm.pc, stack: raw ? [...vm.stack, ...raw] : [...vm.stack], marks: raw ? [...vm.marks, vm.stack.length] : [...vm.marks], calls: [...vm.calls], ...more() };
    return (this.walking ??= this.walk().finally(() => { this.walking = null; })); // a walk still running finishes first
  }
  async walk() {
    while (this.next) {
      const start = this.next, { gen } = this; this.next = null;
      try {
        const { needs, reach, failed, busy, longest } = await lookAhead(start, this.data);
        if (gen !== this.gen || this.next) continue; // the game has moved on since
        Object.assign(this, { needs, reach, failed, busy, longest, at: new Map(needs.map((n, i) => [n.key, i])), from: 0 }); this.plan();
      } catch (e) { console.warn(`Could not look ahead: ${e.message}`); }
    }
  }
  // The scene has asked for this: the window moves on past it.
  took(kind, name) { const i = this.at.get(needKey(kind, name)); if (i === undefined || i < this.from) return; this.from = i + 1; this.plan(); }
  // The game has stopped. What is loading finishes into the caches.
  clear() { Object.assign(this, { gen: this.gen + 1, needs: [], at: new Map(), from: 0, queue: [], next: null, last: null, reach: 0 }); }

  // The window: from `from` on, so many of each kind, nearest first. It takes the place of what was still waiting.
  plan() {
    const left = { ...AHEAD }, jobs = []; let open = Object.values(left).reduce((a, b) => a + b);
    for (let i = this.from; i < this.needs.length && open > 0; i++) {
      const n = this.needs[i]; if (!(left[n.kind] > 0) || !this.wanted(n)) continue; left[n.kind]--; open--;
      jobs.push(() => this.load[n.kind](n.name));
    }
    this.queue = jobs; this.pump();
  }
  pump() {
    while (this.running < AT_ONCE && this.queue.length) {
      const job = this.queue.shift(); this.running++;
      Promise.resolve().then(job).catch(() => {}) // the scene asks again for what it needs, and says what is missing
        .finally(() => { this.running--; this.pump(); });
    }
  }
}
