// What the script will ask for next, found without showing or playing anything: the game's own VM runs on from where the story
// stands, on a copy of its variables, with a host that only notes the pictures and sounds its commands name.
// Where the player decides (a story choice, a place on the map, the title, the mode menu, a question) it goes on every way they
// can choose, once at each place; on the title only New game and Continue. Screens whose answer does not change the way on (the chapter result, options, album, chart
// and save row) it passes as if left at once. No browser APIs, so it also runs in Node.
import { VM, Vars, RESULT, CHOICE, strings } from './vm.js';
import { Art } from './art.js';
import { parse } from './stage.js';
import { musicFile, effectFile, voiceFile } from './sound.js';
import { OPENS, deckOf, kindOf, plateOf, movesAfter } from './console.js';

export const HORIZON = 600; // commands and lines looked ahead, counted from where the game stands
const STEPS = 150000;       // steps of the script run in all, over every way: the loops that clear or count, with no command, run up to 28,000
const WAYS = 24;            // ways run in all, the first one included
const BREATH = 4;           // ms it runs at a time before it lets the page draw and answer
// The console requests that wait for the player: place list, chapter result, chart, title, options, album, mode menu, question box, save row.
export const ASKS = [102, 112, 122, 142, 162, 172, 182, 202, 222];
const ANSWERS = { 142: [0, 1], 182: [0, 1], 202: [0, 1] }; // the answers followed (screens.js): New game and Continue on the title, both modes, yes and no

/** A need's name in the list: what the prefetcher matches the scene's own loads by. */
export const needKey = (kind, name) => `${kind}|${name}`;

// The script's variables for one way: what it has written, over the copy of the game's own that the look ahead started with.
class Draft {
  constructor(base, own = new Map()) { Object.assign(this, { base, own, table: base.table, names: base.names }); }
  read(scope, type, n) { const k = `${scope}${type}${n}`; return this.own.has(k) ? this.own.get(k) : this.base.read(scope, type, n); }
  write(scope, type, n, x) { this.own.set(`${scope}${type}${n}`, Vars.kept(type, x)); }
  fork() { return new Draft(this.base, new Map(this.own)); }
}
for (const k of ['get', 'set', 'table2']) Draft.prototype[k] = Vars.prototype[k];

/**
 * The needs ahead of `start`, nearest first: { kind, name, key, far }, kind being 'picture' (an Art key), or 'voice',
 * 'effects' or 'music' (a file under assets/sound, as Sound plays it). `far` counts the commands and lines before it.
 * `start` is where the script stands: pc, stack, calls, marks, its own copy of the variables (`vars`), the choices being
 * offered (`items`) and the preloaded pictures (`preset`). `voices` is data/voices.json.
 * Answers { needs, reach, failed, busy, longest }: `reach` is the most commands and lines any way got through, `failed` why ways
 * ended early, `busy` the ms it ran in all and `longest` the most ms it ran without a break.
 */
export async function lookAhead(start, { script, voices }, horizon = HORIZON) {
  const needs = new Map(), queue = [{ ...start, steps: 0, far: 0, vars: new Draft(start.vars) }], forked = new Set(), failed = new Set(); let reach = 0, left = STEPS, woke = performance.now(), busy = 0, longest = 0;
  for (let ways = 0; queue.length && ways < WAYS && left > 0; ways++) await run(queue.shift());
  rest();
  return { needs: [...needs.values()].sort((a, b) => a.far - b.far), reach, failed: [...failed], busy, longest };

  // The time it has run since the last break; after BREATH, a break. The VM waits for it, as for any command that takes time.
  function rest() { const t = performance.now() - woke; busy += t; longest = Math.max(longest, t); }
  function breathe() {
    if (performance.now() - woke < BREATH) return; rest();
    return new Promise(r => setTimeout(r)).then(() => { woke = performance.now(); });
  }

  async function run(way) {
    const said = () => ++way.far <= horizon || !(vm.stopped = true);
    const vm = new VM(script, way.vars, { text: () => { said(); return breathe(); }, command: (id, raw) => { if (said()) command(way, vm, id, raw); return breathe(); } });
    Object.assign(vm, { pc: way.pc, stack: [...way.stack], calls: [...way.calls], marks: [...way.marks], steps: way.steps, limit: way.steps + left });
    way.answer?.(vm);
    try { await vm.run(); } catch (e) { failed.add(e.message); } // a way the story does not go: an answer it never gets, or past where a picture was missing
    left -= vm.steps - way.steps; reach = Math.max(reach, Math.min(way.far, horizon));
  }

  function note(way, kind, name) {
    if (!name) return; const key = needKey(kind, name), had = needs.get(key);
    if (!had || had.far > way.far) needs.set(key, { kind, name, key, far: way.far });
  }

  // The way stops here. The ways on from here, one for each answer, wait their turn, unless another way has already split here.
  function split(way, vm, answers) {
    vm.stopped = true; if (forked.has(vm.at)) return; forked.add(vm.at);
    for (const answer of answers) queue.push({ pc: vm.pc, stack: vm.stack, calls: vm.calls, marks: vm.marks, steps: vm.steps, far: way.far, vars: way.vars.fork(), items: [], preset: way.preset, answer });
  }
  function choose(n) { return v => v.vars.write(0, 'int', CHOICE, n); }

  function command(way, vm, id, raw) {
    const a = raw.map(x => vm.value(x)), picture = file => file && note(way, 'picture', Art.key(file)), { vars } = way;
    if (strings(vars, id, raw, a)) return;
    switch (id) {
      case 0x1501: picture(parse(a[1], way.preset).file); return;
      case 0x15c0: way.preset = new Map(way.preset).set(a[0], a[1]); return;
      case 0x1601: note(way, 'effects', effectFile(a[1])); return;
      case 0x1620: { const clip = voices[parseInt(a[0], 10)]; if (clip) note(way, 'voice', voiceFile(clip)); return; }
      case 0x1681: note(way, 'music', musicFile(a[0])); return;
      case 0x1186: way.items = []; return;
      case 0x1187: way.items = [...way.items, { value: a[0] }]; return;
      case 0x118f: way.items = [...way.items, { jump: a[0] }]; return;
      case 0x1188: for (const name of OPENS[id]) picture(name); split(way, vm, way.items.map(item => (item.jump !== undefined ? v => v.jump(item.jump) : choose(item.value)))); return;
      case 0xe000: {
        const [n] = a;
        for (const name of OPENS[n] ?? []) picture(name); if (n === 101) for (const card of deckOf(vars)) picture(plateOf(vars, card));
        if (n === 102) {
          const moves = Math.max(0, Math.min(19, vars.get('$te')));
          split(way, vm, deckOf(vars).map(card => v => { v.vars.set('$select_card_result', 0); v.vars.set('$select_card_no', card); v.vars.set('$te', movesAfter(moves, kindOf(vars, card))); }));
        }
        if (ANSWERS[n]) split(way, vm, ANSWERS[n].map(choose));
        if (n === 112) vars.write(0, 'int', CHOICE, 0); // Continue
        if (n === 122 || n === 222) vars.write(0, 'int', RESULT, 0);
      }
    }
  }
}
