// The shape of the story, read once from the compiled script and the program's tables: for the flowchart (screens.js) and for
// knowing which lines have been read (memory.js). A chapter is a row of stages; a stage is the pack of place cards on offer then;
// a card plays one scene, a label of the script that the game calls and that returns to the map. No browser APIs, so it also runs in Node.
const VAR = new Set([0x40, 0x41, 0x42, 0x44, 0x45, 0x46, 0x51, 0x52, 0x53]), WORD = new Set([0x03, 0x13, 0x05, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x14, 0x20, 0x21, 0x22]);
const DEBUG = /デバッグ|でばぐ|DEBUG/i, DEV = 849; // the choices that only the developers' menu leads to, and the flag that it sets (developers())
export const READS = [0x100a, 0x16a0]; // besides the lines themselves (opcode 1): a word inside a line, and a movie

// Every step of the script in order: where it is, its opcode, and its number, or for a string where the string is.
function steps(script) {
  const { bytes, view, base } = script, end = bytes.length - base, grow = a => { const b = new a.constructor(a.length * 2); b.set(a); return b; };
  let at = new Int32Array(1 << 18), op = new Uint8Array(at.length), n = new Int32Array(at.length), k = 0;
  for (let pc = 0; pc < end; k++) {
    if (k === at.length) { at = grow(at); op = grow(op); n = grow(n); }
    const o = bytes[base + pc]; at[k] = pc++; op[k] = o;
    if (o === 0x01 || o === 0x02 || o === 0x0f) { n[k] = pc; pc += 4 + view.getInt32(base + pc, true); }
    else if (VAR.has(o) || WORD.has(o)) { n[k] = view.getInt32(base + pc, true); pc += 4; }
    else if (o === 0x0c) { pc += 4; pc += 4 + view.getInt32(base + pc, true); }
  }
  return { at: at.subarray(0, k), op: op.subarray(0, k), n: n.subarray(0, k), length: k };
}

export class Story {
  // `vars` is a Vars (vm.js): the tables and the names of the variables.
  constructor(script, vars) {
    const s = this.steps = steps(script); this.script = script;
    // What can be read, in the order of the script: every line, word and movie, by its place.
    const lines = []; for (let i = 0; i < s.length; i++) if (s.op[i] === 0x01 || (s.op[i] === 0x05 && READS.includes(s.n[i]))) lines.push(s.at[i]); this.lines = Int32Array.from(lines);
    const C = vars.table2('CHAPTER_DATA'), P = vars.table2('CARD_PACK_DATA'), names = vars.table2('cardStrInfo'), info = vars.table2('cardValInfo'), titles = vars.table2('CHAPTER_SUB_TITLE');
    this.seen = new Int32Array(s.length); this.round = 0; this.next = vars.names.get('$next_chapter').at; this.chapter = vars.names.get('$chapter').at; this.flag = vars.names.get('$flag').at;
    this.cards = new Map(); this.byLabel = new Map(); this.chapters = [];
    for (let c = 1; c * 10 < C.length; c++) {
      const [start, count, , done, , , , , number, route] = C.slice(c * 10, c * 10 + 10); if (!done) continue; // the chapter the debug menu starts has no mark of its own
      const here = new Set(), stages = [], next = new Set();
      for (let k = 0; k < count; k++) {
        const stage = []; for (const card of P.slice((start + k) * 10, (start + k) * 10 + 10)) {
          if (card <= 0 || here.has(card) || !names[card] || !script.labels.has(names[card])) continue; here.add(card); stage.push(card);
          const walk = this.walk(names[card]); for (const to of walk.next) next.add(to);
          if (!this.cards.has(card)) { this.cards.set(card, { card, label: names[card], kind: info[card * 6], own: info[card * 6 + 1], place: info[card * 6 + 4], chapter: c, stage: k, choices: walk.choices }); this.byLabel.set(names[card], card); }
        }
        stages.push(stage);
      }
      this.chapters.push({ chapter: c, number, route, done, title: titles[c * 4], stages, next: [...next] });
    }
    // `$next_chapter` is mostly this chapter plus some: those were noted as offsets from the chapter, made whole here.
    for (const ch of this.chapters) ch.next = [...new Set(ch.next.map(to => (typeof to === 'object' ? ch.chapter + to.by : to)))].filter(to => this.chapterOf(to)).sort((a, b) => a - b);
    for (const ch of this.chapters) ch.from = this.chapters.filter(o => o.next.includes(ch.chapter)).map(o => o.chapter);
  }
  chapterOf(c) { return this.chapters.find(ch => ch.chapter === c); }
  // Where a place of the script is among the steps.
  index(at) { const { at: list } = this.steps; let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m] <= at) lo = m; else hi = m - 1; } return lo; }
  text(i) { return this.script.str(this.script.base + this.steps.n[i]).text; }
  // Follows a scene from its label to where it returns, along every branch, without going into what it calls.
  // Answers the story choices it offers, and the chapters it sends the story to next: { by } for $chapter plus some.
  walk(label) {
    const s = this.steps, round = ++this.round, todo = [this.index(this.script.labels.get(label))], choices = [], next = [];
    while (todo.length) {
      for (let i = todo.pop(); i < s.length && this.seen[i] !== round; i++) {
        this.seen[i] = round; const o = s.op[i], n = s.n[i];
        if (o === 0x07) { todo.push(this.index(n)); break; }
        if (o === 0x08 || o === 0x09) { todo.push(this.index(n)); continue; }
        if (o === 0x0e || o === 0x15) break;
        if (this.developers(i)) { todo.push(this.index(s.n[i + 5])); break; }
        if (o === 0x05 && n === 0x1188) { const c = this.choice(i); if (c) choices.push(c); }
        // $next_chapter = $chapter + k, or = k
        if (o === 0x40 && n === this.next) {
          if (s.op[i + 1] === 0x40 && s.n[i + 1] === this.chapter && s.op[i + 2] === 0x03 && s.op[i + 3] === 0x83) next.push({ by: s.n[i + 2] });
          else if (s.op[i + 1] === 0x03 && s.op[i + 2] === 0x9a) next.push(s.n[i + 1]);
        }
      }
    }
    return { choices: choices.sort((a, b) => a.at - b.at), next };
  }
  // `if ($flag[849] == 1)`, at step `i`: only the developers' menu (DebugGameMenu2) sets that flag, so what it guards is never played.
  developers(i) {
    const { op, n } = this.steps;
    return op[i] === 0x41 && n[i] === this.flag && op[i + 1] === 0x03 && n[i + 1] === DEV && op[i + 2] === 0xf0 && op[i + 3] === 0x03 && n[i + 3] === 1 && op[i + 4] === 0x93 && op[i + 5] === 0x08;
  }
  // The choice asked at step `i`: its place (the game's vm.at there) and its answers, each with its text in the script. Null for the developers' own.
  choice(i) {
    const s = this.steps, options = []; let j = i - 1; while (j > 0 && i - j < 600 && !(s.op[j] === 0x05 && s.n[j] === 0x1186)) j--;
    for (let k = j + 1; k < i; k++) if (s.op[k] === 0x05 && (s.n[k] === 0x1187 || s.n[k] === 0x118f)) { let m = k - 1; while (m > j && s.op[m] !== 0x02 && s.op[m] !== 0x06) m--; options.push({ raw: s.op[m] === 0x02 ? this.text(m) : '' }); }
    return options.length && !options.some(o => DEBUG.test(o.raw)) ? { at: s.at[i], options } : null;
  }
}
