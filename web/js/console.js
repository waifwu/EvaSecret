// Pictures the console program draws by itself, over the script's layers: the place list, the story map,
// the relationship gauges, the chapter result and the scenario chart. Positions, speeds and colours are the program's own.
// Every movement is a generator that takes one step per 60th of a second, so fast-forward can simply run it to its end.
import { Reel, shade } from './art.js';
const WHITE = [1, 1, 1], towards = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
// The pictures the program's own screens load, by the console request that opens them: the place list, the chapter result, the chart,
// the gauges and the story map here, and in screens.js the title, the mode menu, a question and a story choice (its command, 0x1188).
export const OPENS = { 101: ['CS_00', 'CS_01', 'CS_G1', 'CS_MENU', 'PLCXXX'], 111: ['RS_BG00', 'RS01', 'RS02'], 121: ['CHT_BG', 'CHT_01'], 131: ['CS_GAGE'], 151: ['CS_HEX'], 142: ['TITLE_BG', 'TL_MENU'], 182: ['MODE_BG01', 'MODE01'], 202: ['W_DIALG'], 0x1188: ['W_SLCT'] };
// The places on offer, and the picture of each place's card.
export const deckOf = vars => Array.from({ length: 10 }, (_, i) => vars.get('$view_card_deck', i)).filter(c => c > 0 && !(c & 0x8000));
export const kindOf = (vars, card) => vars.table2('cardValInfo')[card * 6];
export const plateOf = (vars, card) => vars.table2('CARD_IMAGE')[vars.table2('cardValInfo')[card * 6 + 4]];
// The moves left after going to a place of this kind: an ending (0) or a 5 costs one, any other place gives one back.
export const movesAfter = (left, kind) => ([0, 5].includes(kind) ? Math.max(0, left - 1) : Math.min(19, left + 1));

class Part {
  constructor(owner) { this.owner = owner; this.reset(); }
  get vars() { return this.owner.game.vars; }
  reset() { this.shown = false; this.hidden = false; this.alpha = 0; this.job = null; this.after?.(); this.after = null; }
  load(names) { const { game } = this.owner; return game.current(Promise.all(names.map(n => game.art.load(n)))); }
  async art(...names) { const list = await this.load(names); this.S = { ...this.S, ...Object.fromEntries(names.map((n, i) => [n, list[i]])) }; }
  run(job) { this.snap(); this.job = job; if (this.owner.game.stage.calm) this.snap(); }
  step() { if (this.job?.next().done) { this.job = null; const f = this.after; this.after = null; f?.(); } }
  snap() { for (let i = 0; this.job && i < 5000; i++) this.step(); }
  sound(n) { const { game } = this.owner; if (!game.fast) game.sound.click(n); }
  *fade(to, by) { while (this.alpha !== to) { this.alpha = towards(this.alpha, to, by); yield; } if (!to) this.shown = false; }
  close(by) { if (this.shown) this.run(this.fade(0, by)); }
  put(ctx, name, frame, x, y, { tint = WHITE, alpha = 1, sx = 1, sy = 1, turn = 0, dx = 0, dy = 0 } = {}) {
    const f = this.S[name].frames[frame], a = this.alpha * alpha; if (a <= 0 || !sx || !sy) return; ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.translate(x + dx, y + dy); if (turn) ctx.rotate(turn); ctx.scale(sx, sy); ctx.drawImage(shade(f, tint), f.x, f.y, f.w, f.h); ctx.restore();
  }
}

// The list of places to go, with the chapter number, the route name and the moves left.
class Cards extends Part {
  reset() { super.reset(); this.list = []; this.over = false; this.at = 0; this.top = 0; this.menu = 0; this.menuOpen = false; this.flash = this.ghost = null; this.number = 1; this.bar = null; }
  async open(first) {
    const { vars } = this, deck = deckOf(vars);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } // the original deals them in random order
    const files = deck.map(c => plateOf(vars, c)); await this.art(...OPENS[101]); const plates = await this.load(files);
    const dealt = deck.map((card, i) => ({ card, kind: kindOf(vars, card), file: files[i], get frame() { return plates[i].frames[0]; }, y: 182, on: true })), kept = first || this.over ? [] : this.list, { at } = this;
    this.reset(); this.list = kept.length ? kept : dealt;
    const chapter = vars.get('$chapter'), signal = vars.table2('SIGNAL_TBL'), s = chapter * 20 + Math.max(0, Math.min((vars.get('$scc') - 1) * 2, 18));
    Object.assign(this, { shown: true, back: new Reel(this.S.CS_01, 0), chapter: vars.table2('CHAPTER_DATA')[chapter * 10 + 8], route: Math.min(vars.get('$rootNo'), 2), left: Math.max(0, Math.min(19, vars.get('$te'))), low: [signal[s], signal[s + 1]], at: kept.length ? at : this.middle });
    this.run(first ? this.first() : kept.length ? this.changed(dealt) : this.again());
  }
  get middle() { return Math.max(0, (this.list.length - 1) >> 1); }
  rest(i) { return 182 + 51 * (i - this.at); }
  slide(by = 5.1) { let moving = false; this.list.forEach((p, i) => { const y = this.rest(i); if (p.y !== y) { p.y = towards(p.y, y, by); moving = true; } }); return moving; }
  *first() { this.list.forEach((p, i) => { p.y = this.rest(i); }); this.alpha = 0; this.top = -80; this.bar = 1; while (this.top < 0) { this.top += 4; yield; } yield* this.fade(1, 0.05); this.bar = null; } // the bar at the top slides in before the rest fades in
  *again() { for (const p of this.list) p.on = false; yield* this.fade(1, 0.05); for (const p of this.list) p.on = true; while (this.slide()) yield; }
  // Back from a side scene the list is still as it was: places that are gone fold up, the others close the gap, and new ones slide out from the middle to the end.
  *changed(dealt) {
    yield* this.fade(1, 0.05); const there = p => dealt.some(d => d.card === p.card), gone = this.list.filter(p => !there(p)); for (const p of gone) { p.sx = p.on ? this.width(p) : 0; p.sy = 1; }
    while (gone.some(p => p.sx > 0)) { for (const p of gone) if (p.sx > 0) { p.sx = Math.max(0, p.sx - 0.075); p.sy += 0.05; } yield; }
    this.list = this.list.filter(there); for (const p of this.list) { p.on = true; p.sx = undefined; } this.at = Math.max(0, Math.min(this.at, this.list.length - 1)); while (this.slide()) yield;
    const fresh = dealt.filter(d => !this.list.some(p => p.card === d.card)), none = !this.list.length; this.list.push(...fresh); if (none) this.at = this.middle; while (this.slide()) yield;
  }
  *turning() { while (this.slide()) yield; }
  turn(i) { this.at = i; if (!this.job) this.run(this.turning()); } // a turn already under way simply gets a new goal
  *opening(to) { while (this.menu !== to | this.slide()) { this.menu = towards(this.menu, to, 0.125); yield; } }
  toggle(open) { this.menuOpen = open; this.run(this.opening(open ? 1 : 0)); }
  // Going somewhere costs a move; the bonus scenes (kinds 1 to 4) give one.
  pick() { const p = this.list[this.at]; this.sound(p.kind === 0 ? 7 : p.kind === 5 ? 9 : 8); this.over = p.kind === 0; this.willBe = movesAfter(this.left, p.kind); this.run(this.picking(p)); return { card: p.card, left: this.willBe }; }
  *picking(p) {
    if (p.kind === 0) for (let moving = true; moving;) { moving = false; for (const q of this.list) if (q !== p && q.on) { q.y = towards(q.y, 182, 7.65); q.gather = true; if (q.y === 182) q.on = false; else moving = true; } yield; }
    const both = [this.counting(p.kind === 0 || p.kind === 5), this.flashing(p)]; while (both.filter(g => !g.next().done).length) yield;
  }
  *counting(loses) {
    const g = this.ghost = { n: this.left, dx: 0, dy: 0, s: 1, alpha: 1, tint: [2, 2, 2] };
    if (loses) { while (g.alpha > 0) { g.alpha -= 0.01; if (g.alpha < 0.3) this.left = this.willBe; if (g.alpha < 0.35 && (g.s -= 0.125) <= 0) break; g.dx += 0.5; g.dy -= 0.5; yield; } }
    else {
      g.alpha = 0; while (this.number < 2.5) { this.number = Math.min(2.5, this.number + 0.2); yield; }
      Object.assign(g, { n: this.willBe, s: 2.5, alpha: 1, tint: [2.5, 2.5, 2.5] }); this.left = this.willBe; yield; yield;
      while (g.alpha > 0) { this.number = Math.max(1, this.number - 0.1); g.dx += 0.1; g.dy -= 0.1; g.alpha -= 0.02; yield; } this.number = 1;
    }
    this.left = this.willBe; this.ghost = null;
  }
  *flashing(p) {
    const f = this.flash = { y: p.y, sx: 1, sy: 1, alpha: 0 }; p.sx = 1; yield;
    while ((f.sx -= 0.125) > 0.125) { p.sx = f.sx; f.alpha = Math.min(1, f.alpha + 0.125); yield; }
    p.on = false; f.alpha = 1; f.sx = 0.011; yield; while (f.alpha > 0) { f.sy += 0.4; f.alpha -= 0.05; yield; } this.flash = null;
  }
  close() { if (this.shown) this.run(this.leaving()); }
  *leaving() { yield* this.fade(0, 0.025); if (this.over) this.list = []; } // the main story deals a new list
  width(p) { return Math.max(0, Math.cos((p.y - 182) / 153)); } // plates away from the middle are turned to the side
  draw(ctx, ticks) {
    this.back.advance(ticks); this.back.draw(ctx, 0, 0, { alpha: this.alpha }); for (const f of [21, 20, 19]) this.put(ctx, 'CS_00', f, 474, 182);
    for (const p of this.list) if (p.on) {
      const d = Math.abs(p.y - 182), t = Math.min(1, d / 51), alpha = p.gather && d < 51 ? d * 0.0137 : 1 - 0.3 * d / 51; if (alpha <= 0) continue;
      ctx.save(); ctx.globalAlpha = Math.min(this.alpha, alpha); ctx.translate(474, p.y); ctx.scale(p.sx ?? this.width(p), p.sy ?? 1); ctx.drawImage(shade(p.frame, [1 - 0.5 * t, 0.5 + 0.5 * t, 0.16 + 0.84 * t]), p.frame.x, p.frame.y, p.frame.w, p.frame.h); ctx.restore();
    }
    const f = this.flash, g = this.ghost, n = this.number; if (f) this.put(ctx, 'PLCXXX', 0, 474, f.y, f);
    this.put(ctx, 'CS_G1', 20, 540, 387); this.put(ctx, 'CS_G1', this.left, 540, 387, { sx: n, sy: n, tint: [n, n, n] }); this.put(ctx, 'CS_G1', this.low[0] < this.left ? 21 : this.low[1] < this.left ? 22 : 23, 540, 387);
    if (g) this.put(ctx, 'CS_G1', g.n, 540, 387, { ...g, sx: g.s, sy: g.s });
    this.put(ctx, 'CS_MENU', this.menuOpen ? 11 : 10, 278, 400);
  }
  drawTop(ctx) {
    if (this.menu) { const g = ctx.createLinearGradient(0, 0, 0, 448); g.addColorStop(0, `rgb(0 0 0 / ${0.86 * this.menu})`); g.addColorStop(1, `rgb(0 0 0 / ${0.19 * this.menu})`); ctx.globalAlpha = this.alpha; ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 448); ctx.globalAlpha = 1; }
    const a = this.alpha; this.alpha = this.bar ?? a;
    this.put(ctx, 'CS_00', 0, 0, this.top); this.put(ctx, 'CS_00', 2 + Math.floor(this.chapter / 10) % 10, 197, 16 + this.top); this.put(ctx, 'CS_00', 2 + this.chapter % 10, 219, 16 + this.top); this.put(ctx, 'CS_00', 12 + this.route, 392, 13 + this.top); this.alpha = a;
  }
}

// One hexagon per scene of the chapter. `state` is 0 to 5 for a scene already seen (its kind), -1 still open, -2 out of reach.
export const FILL = { 0: [0, 0.8, 0.35], 1: [0.45, 0.5, 0.7], 2: [0.45, 0.5, 0.7], 3: [0.45, 0.5, 0.7], 4: [0.45, 0.5, 0.7], 5: [0.59, 0.59, 0.59], [-1]: WHITE, [-2]: [0.2, 0.2, 0.2] };
const ANGLES = [...Array.from({ length: 16 }, (_, i) => i * 0.2), Math.PI, ...Array.from({ length: 15 }, (_, i) => -3 + i * 0.2), 0];
class Story extends Part {
  reset() { super.reset(); this.cells = []; this.rings = []; this.states ??= {}; }
  forget() { this.states = {}; }
  state(card, until) {
    const { vars } = this, info = vars.table2('cardValInfo'), [kind, own, needs, blocks] = info.slice(card * 6, card * 6 + 4), flag = n => (n < 1000 ? vars.get('$flag', n) : vars.get('@com_flag', n - 1000));
    if (this.chart) return vars.get('@com_flag', own) ? kind : -2;
    return vars.get('$flag', own) ? kind : vars.get('$card_pack') <= until && !(needs && !flag(needs)) && !(blocks && flag(blocks)) ? -1 : -2;
  }
  async open(again, chart) {
    await this.art(...OPENS[151]); const { vars, states } = this, info = vars.table2('cardValInfo'), chapter = vars.get('$chapter'); this.reset(); if (this.chart !== chart || this.chapter !== chapter) this.states = {};
    Object.assign(this, { shown: true, chart, chapter }); const old = this.states === states ? states : {};
    this.cells = (this.owner.map[chapter] ?? []).map(([card, col, row, until]) => ({ card, until, kind: info[card * 6], x: col * 35 + 73, y: row * 20 + (chart ? 58 : 98), state: old[card] ?? this.state(card, until), alpha: 1, turn: 0, s: 1 }));
    for (const c of this.cells) this.states[c.card] = c.state; this.run(again ? this.back() : this.appear());
  }
  *appear() { this.alpha = 1; for (const c of this.cells) c.alpha = 0; for (let t = 0, left = true; left; t++) { left = false; this.cells.forEach((c, i) => { if (t > 3 * i) c.alpha = Math.min(1, c.alpha + 0.1); if (c.alpha < 1) left = true; }); yield; } }
  *back() { this.alpha = 0; yield* this.fade(1, 0.1); yield* this.flips(); }
  *flips() {
    const changed = this.cells.map(c => [c, this.state(c.card, c.until)]).filter(([c, to]) => c.state !== to); if (changed.length) this.owner.game.fast || this.owner.game.sound.effect('ui1', '!10');
    for (let t = 0; t < 8 * (changed.length - 1) + ANGLES.length; t++) { changed.forEach(([c, to], i) => { const k = t - 8 * i; if (k < 0 || k >= ANGLES.length) return; c.turn = ANGLES[k]; if (k === 9) this.states[c.card] = c.state = to; }); yield; }
    for (const [c, to] of changed) { this.states[c.card] = c.state = to; c.turn = 0; }
  }
  change(card) { this.run(card ? this.chosen(card) : this.flips()); }
  *chosen(card) {
    const c = this.cells.find(x => x.card === card); if (!c) return; const to = this.state(c.card, c.until); if (c.state !== to) this.owner.game.fast || this.owner.game.sound.effect('ui1', '!10'); this.top = c;
    this.rings = [0, 14, 28, 42].map(wait => ({ x: c.x, y: c.y, wait, s: 1, alpha: 1, turn: 0, tint: FILL[to] })); let speed = 0.22, k = 0, spinning = true;
    while (spinning || this.rings.length) {
      if (spinning) { c.s = Math.max(1, c.s + speed); speed -= 0.02; c.turn = ANGLES[++k % 32]; if (k === 9) this.states[c.card] = c.state = to; if (c.s <= 1 && k % 32 === 0) spinning = false; }
      for (const r of this.rings) if (r.wait-- <= 0) { r.s += 0.05; r.alpha -= 0.02; r.turn += 0.01; }
      this.rings = this.rings.filter(r => r.alpha > 0); yield;
    }
    this.states[c.card] = c.state = to; c.turn = 0; c.s = 1; this.top = null;
  }
  draw(ctx) {
    const one = c => { const o = { alpha: c.alpha, sx: c.s, sy: c.s * Math.cos(c.turn) }; this.put(ctx, 'CS_HEX', 0, c.x, c.y, { ...o, tint: FILL[c.state] ?? WHITE }); this.put(ctx, 'CS_HEX', 2, c.x, c.y, { ...o, tint: c.kind === 0 ? [1, 1, 0] : WHITE }); };
    for (const c of this.cells) if (c !== this.top) one(c); for (const r of this.rings) if (r.wait < 0) this.put(ctx, 'CS_HEX', 2, r.x, r.y, { alpha: r.alpha, sx: r.s, sy: r.s, turn: r.turn, tint: r.tint }); if (this.top) one(this.top);
  }
}

// How close Ayanami, Shinji and Asuka feel.
const BARS = [['$ayanami', 25, 28, 17, 324, 97, 332], ['$shinji', 26, 29, 37, 358, 117, 366], ['$asuka', 27, 29, 57, 392, 137, 400]];
class Gauges extends Part {
  now() { return BARS.map(([name]) => this.vars.get(name)); }
  async open(still) { await this.art(...OPENS[131]); this.reset(); Object.assign(this, { shown: true, values: this.now(), dim: this.vars.get('$rootNo') !== 0, x: 0 }); this.run(still ? this.fade(1, 0.1) : this.slideIn()); }
  *slideIn() { this.x = -180; for (let v = 16; this.x < 0; v = Math.max(1, v - 0.7)) { this.x = Math.min(0, this.x + v); this.alpha = Math.min(1, this.alpha + 0.1); yield; } this.alpha = 1; }
  change() { if (this.shown) this.run(this.counting()); }
  *counting() { const to = this.now(); if (to.some((v, i) => v !== this.values[i])) this.sound(8); while (to.some((v, i) => v !== this.values[i])) { this.values = this.values.map((v, i) => towards(v, to[i], 1)); yield; } for (let i = 0; i < 20; i++) yield; }
  draw(ctx) {
    const o = this.dim ? { tint: [0.5, 0.5, 0.5], alpha: 0.5 } : {};
    BARS.forEach(([, plate, line, ax, ay, bx, by], i) => { const v = this.values[i]; this.put(ctx, 'CS_GAGE', plate, ax + this.x, ay, o); this.put(ctx, 'CS_GAGE', line, ax + this.x, ay, o); if (v > 0) this.put(ctx, 'CS_GAGE', Math.min((v + 3) >> 2, 25) - 1, bx + this.x, by, o); });
  }
}

class Result extends Part {
  async open() { await this.art(...OPENS[111]); this.reset(); this.shown = true; this.back = new Reel(this.S.RS_BG00, 0); this.select(0); this.run(this.fade(1, 0.1)); }
  select(i) { if (this.at === i && this.items) return; this.at = i; this.items = [new Reel(this.S.RS01, i ? 1 : 0), new Reel(this.S.RS01, i ? 2 : 3)]; }
  draw(ctx, ticks) { this.back.advance(ticks); this.back.draw(ctx, 0, 0, { alpha: this.alpha }); this.items.forEach((r, i) => { r.advance(ticks); r.draw(ctx, 489, 267 + 80 * i, { alpha: this.alpha }); }); this.put(ctx, 'RS02', 0, 336, 16); }
}

// The scenario chart in the Extra menu: one mark per chapter, lit once the chapter has been finished.
class Chart extends Part {
  node(i) { const [chapter, up, down, left, right, x, y] = this.owner.chart[i]; return { chapter, up, down, left, right, x, y }; }
  open_(i) { const { chapter } = this.node(i); return chapter > 0 && !!this.vars.get('@com_flag', this.vars.table2('CHAPTER_DATA')[chapter * 10 + 3]); }
  async open() {
    await this.art(...OPENS[121]); const title = await this.name(1); this.reset(); Object.assign(this, { shown: true, at: 1, chosen: 1, title, back: new Reel(this.S.CHT_BG, 0), frame: new Reel(this.S.CHT_01, 0) });
    this.marks = this.owner.chart.map((_, i) => i && [2 * i - 1, 2 * i].map(a => new Reel(this.S.CHT_01, a))); this.run(this.fade(1, 0.1));
  }
  // The picture with the name of the chapter at mark `i`.
  async name(i) { const { chapter } = this.node(i), file = chapter && this.vars.table2('CHAPTER_SUB_TITLE')[chapter * 4 + 3]; if (!file) return null; const [s] = await this.load([file]); return new Reel(s, 0); }
  async choose() { const i = this.chosen = this.at; this.title = null; this.title = await this.name(i); return this.node(i).chapter; }
  draw(ctx, ticks) {
    this.back.advance(ticks); this.back.draw(ctx, 0, 0, { alpha: this.alpha }); this.frame.advance(ticks); this.frame.draw(ctx, 168, 216, { alpha: this.alpha });
    for (let i = 1; i < this.owner.chart.length; i++) {
      const n = this.node(i), r = this.marks[i][i === this.chosen ? 1 : 0]; r.advance(ticks); if (!n.chapter) continue;
      const [tint, alpha] = i === this.at ? [2, 1] : i === this.chosen ? [1, 1] : this.open_(i) ? [1, 0.7] : [0.2, 0.5]; r.draw(ctx, n.x, n.y, { alpha: this.alpha * alpha, tint: [tint, tint, tint] });
    }
    this.title?.draw(ctx, 328, 16, { alpha: this.alpha });
  }
}

export class Console {
  constructor(game, map, chart) { Object.assign(this, { game, map, chart, spare: 0 }); this.cards = new Cards(this); this.story = new Story(this); this.gauges = new Gauges(this); this.result = new Result(this); this.chartScreen = new Chart(this); }
  get parts() { return [this.cards, this.story, this.gauges, this.result, this.chartScreen]; }
  clear() { for (const p of this.parts) p.reset(); this.story.forget(); }
  frame(ctx, ticks) {
    this.spare += ticks; for (; this.spare >= 1; this.spare--) for (const p of this.parts) p.step();
    const on = p => p.shown && !p.hidden, { cards, story, gauges, result, chartScreen } = this;
    for (const p of [cards, chartScreen, result, story, gauges]) if (on(p)) p.draw(ctx, ticks); if (on(cards)) cards.drawTop(ctx);
  }
  // Waits until these have stopped moving. Fast-forward runs them to their end at once.
  async rest(...parts) { for (const p of parts) if (p.job) await this.game.wait(done => { p.after = done; return () => { p.after = null; }; }).then(() => p.snap()); }
  // A save made while a screen was open, or by an older version, may need it built again at once.
  async ready(...parts) { for (const p of parts) { if (!p.shown) { await p.open(true, false); p.snap(); } p.hidden = false; } }
  save() { const s = p => (p.shown ? { hidden: p.hidden } : null), { cards, story, gauges, result } = this; return { cards: s(cards), gauges: s(gauges), result: s(result), story: s(story), states: story.states, chapter: story.chapter }; }
  async restore(s) { this.clear(); if (!s) return; Object.assign(this.story, { states: s.states ?? {}, chapter: s.chapter, chart: false }); for (const k of ['cards', 'gauges', 'result', 'story']) if (s[k]) { await this[k].open(true, false); this[k].snap(); this[k].hidden = s[k].hidden; } }
}
