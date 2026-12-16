// Connects the script to the picture, text, sound and menus.
import { Script, VM, Vars, RESULT, CHOICE } from './vm.js';
import { Art, Reel } from './art.js';
import { Stage, TICK } from './stage.js';
import { Messages } from './messages.js';
import { Sound, fromPercent } from './sound.js';
import { Console } from './console.js';
import { Screens } from './screens.js';
const $ = id => document.getElementById(id), STORE = 'soe.';
const AUTO = 0, CHAPTER = 10; // saves the game makes itself: at every map, and at the first map of a chapter
const SLOTS = Array.from({ length: 20 }, (_, i) => (i % 10 ? i : 20 + i / 10)); // where the player's 20 slots are kept: 0 and 10 were taken, so those two went to 20 and 21
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(STORE + key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(STORE + key, JSON.stringify(value)); return null; } catch { return 'This browser has no room left for saves.'; } };
const never = () => new Promise(() => {});

class Game {
  constructor({ script, table, images, voices, map, places, album, chart, translation }) {
    Object.assign(this, { translation, voices, waits: new Set(), era: 0, fast: false, auto: false, items: [], skipTo: null, unknown: new Set(), settings: { speed: 2, language: 'en', ...read('settings', {}) } });
    this.script = new Script(script); this.vars = new Vars(table); this.album = { list: album, unlocks: new Set(album.map(a => a[0])), seen: new Set() }; this.readSystem();
    this.art = new Art(images); this.messages = new Messages($('text')); this.messages.onchange = on => { $('hide').disabled = !on; }; this.stage = new Stage($('picture'), this.art, n => this.messages.on(n)); this.stage.console = new Console(this, map, chart); this.screens = new Screens($('screens'), this, places); this.stage.oncaptions = list => this.caption(list); this.speak(this.settings.language);
    this.sound = new Sound(this.settings.levels); const calm = matchMedia('(prefers-reduced-motion: reduce)'); const set = () => { this.stage.calm = calm.matches; }; set(); calm.onchange = set;
  }
  // ---- Language. The story runs from the Japanese script; data/en.json holds the English for every text, by its place in that script.
  get english() { return !!this.translation && this.settings.language === 'en'; }
  speak(language) { this.settings.language = language; this.messages.english = this.english; for (const w of this.messages.windows) this.messages.style(w); for (const id of ['text', 'screens']) $(id).lang = this.english ? 'en' : 'ja'; }
  translate(text) { return this.english ? this.translation.text[this.vm.at.toString(16).padStart(6, '0')] ?? text : text; }
  // English for the lettering in pictures. It comes and goes with its picture.
  caption(list) {
    const root = $('captions'), wanted = this.english ? [...list].filter(([name]) => this.translation.captions[name]) : []; for (const e of [...root.children]) if (!wanted.some(([name]) => name === e.dataset.picture)) e.remove();
    for (const [name, alpha] of wanted) { let e = [...root.children].find(x => x.dataset.picture === name); if (!e) { const [text, place] = this.translation.captions[name]; e = document.createElement('p'); e.textContent = text; e.className = place; e.dataset.picture = name; root.append(e); } if (e.alpha !== alpha) e.style.opacity = e.alpha = alpha; }
  }
  remember() { this.settings.levels = this.sound.level; write('settings', this.settings); }
  // System data outlives a game: finished chapters, scenes seen and album pictures. It is written with every save, and read again when the script starts over.
  readSystem() { const s = read('system', null); if (s) this.vars.load(1, s); this.album.seen = new Set(read('album', [])); }
  writeSystem() { return write('album', [...this.album.seen]) ?? write('system', this.vars.dump(1)); }
  // One setting for the game's options screen and the page's sliders: the step nearest to it, and choosing a step.
  step({ kind, steps }) { const now = kind === 'speed' ? this.settings.speed : this.sound.level[kind], far = steps.map(v => Math.abs((kind === 'speed' ? v : fromPercent(v)) - now)); return far.indexOf(Math.min(...far)); }
  choose_({ kind, steps }, i) { if (kind === 'speed') this.settings.speed = steps[i]; else this.sound.volume(kind, fromPercent(steps[i])); this.remember(); }

  // ---- Waiting. Everything the script waits for goes through here, so clicks, fast-forward and loading can end it.
  wait(start, { click = false, fast = true } = {}) {
    return new Promise(resolve => {
      const w = { click, fast, over: false, done: () => { if (w.over) return; w.over = true; this.waits.delete(w); w.stop?.(); resolve(); } };
      this.waits.add(w); w.stop = start?.(w.done); if (w.over) w.stop?.(); else if (fast && this.fast) setTimeout(w.done, 12);
    });
  }
  sleep(ms, options) { return ms > 0 ? this.wait(done => { const t = setTimeout(done, ms); return () => clearTimeout(t); }, options) : undefined; }
  next() { this.hiding = false; if (this.messages.away) { this.hideText(false); return; } for (const w of [...this.waits]) if (w.click) w.done(); }
  // While a line waits, the original can hide its window to show the picture, or look back through the history.
  // Asked for while a line is still being written, the line is finished first.
  hideText(away = !this.messages.away) {
    const { prompt } = this.stage; if (away) this.setFast(false); if (away && !prompt) { this.next(); this.hiding = true; return; } this.hiding = false; this.messages.hide(away); if (prompt) prompt.away = away; $('hide').setAttribute('aria-pressed', away); if (!away) this.resume();
  }
  setFast(on) { if (this.fast === on) return; if (on && this.messages.away) this.hideText(false); this.fast = on; $('skip').setAttribute('aria-pressed', on); $('text').ariaLive = on ? 'off' : 'polite'; if (on) { this.sound.stop('voice'); for (const w of [...this.waits]) if (w.fast) w.done(); } }
  setAuto(on) { this.auto = on; $('auto').setAttribute('aria-pressed', on); this.resume(); }
  resume() { this.autoTimer?.(); }
  // A line is on screen: wait for a click, or in auto mode for the voice plus time to read.
  async pause() {
    const w = this.messages.window, [, , x, y] = w.prompt, text = w.runs.map(r => r.text).join(''); this.stage.prompt = { x, y, reel: null }; if (this.hiding) this.hideText(true);
    const prompt = this.stage.prompt; this.art.load('W_MWAIT').then(s => { prompt.reel = new Reel(s, 0); });
    await this.wait(done => {
      let timer; this.autoTimer = () => { clearTimeout(timer); if (this.auto) this.sound.ended('voice').then(() => { clearTimeout(timer); timer = setTimeout(() => this.auto && !this.messages.away && !document.querySelector('dialog[open]') && done(), 600 + 45 * text.length); }); }; this.autoTimer();
      return () => { clearTimeout(timer); this.autoTimer = null; };
    }, { click: true });
    if (this.stage.prompt !== prompt) return; if (this.messages.away) this.hideText(false); this.stage.prompt = null;
  }

  // ---- Running the script.
  start(vm) {
    this.vm = vm; $('problem').hidden = true;
    vm.run().catch(e => { if (vm !== this.vm) return; console.error(e); $('problem').hidden = false; $('problem-text').textContent = `The story stopped at ${vm.at?.toString(16)}: ${e.message}`; });
  }
  fresh(label) { const vm = new VM(this.script, this.vars, { text: s => this.text(s), command: (id, raw) => this.command(id, raw) }); if (label) vm.goto(label); return vm; }
  // Every stop starts a new era. Screens and saves that were still loading pictures then must not appear any more.
  async current(job) { const { era } = this, x = await job; return era === this.era ? x : never(); }
  halt() { if (this.messages.away) this.hideText(false); this.hiding = false; this.era++; if (this.vm) this.vm.stopped = true; for (const w of this.waits) { w.over = true; w.stop?.(); } this.waits.clear(); this.safe = null; this.setFast(false); $('screens').replaceChildren(); this.setSkip(null); this.items = []; }
  toTitle() { this.halt(); this.sound.silence(); this.stage.clear(); this.messages.windows.forEach(w => this.messages.clear(w)); this.messages.turn(false); this.start(this.fresh('TitleStart')); }
  setSkip(at) { this.skipTo = at; $('scene').hidden = at === null; }
  skipScene() { if (this.skipTo === null) return; const at = this.skipTo; this.setSkip(null); this.stage.console.gauges.close(0.025); this.sound.stop('voice'); this.vm.jump(at); for (const w of [...this.waits]) w.done(); }

  // ---- Saves hold the exact moment, so a game continues at the same line.
  canSave() { return !!this.safe && this.vm && !this.vm.stopped; }
  slots(mine) { return [...SLOTS.map((n, i) => ({ n, label: `Slot ${i}` })), ...(mine ? [] : [{ n: CHAPTER, label: 'Start of chapter', own: true }, { n: AUTO, label: 'Autosave', own: true }])].map(s => ({ ...s, save: read(`save${s.n}`, null) })); }
  store(slot, moment) { return write(`save${slot}`, moment) ?? this.writeSystem(); }
  save(slot) { return this.store(slot, this.moment()); }
  // The tutorial comes before the first chapter, though the script already counts it as that one. Nothing can be saved in the prologue.
  get tutorial() { const { labels } = this.script, { at } = this.safe; return at >= labels.get('TUTORIAL') && at < labels.get('PROLOGUE'); }
  moment() {
    const { vars, safe, vm } = this, number = vars.table2('CHAPTER_DATA')[vars.get('$chapter') * 10 + 8], line = this.messages.window.runs.map(r => r.text).join('').replace(/\s+/g, ' ');
    const title = this.tutorial ? 'Tutorial' : (this.english && this.translation.titles[vars.get('$chapter')]) || vars.table2('CHAPTER_SUB_TITLE')[vars.get('$chapter') * 4] || (number ? `Chapter ${number}` : 'Prologue');
    const subject = `${title}${vars.get('$chapter_end') ? (this.english ? '\nFinished' : '\n終了') : ''}`;
    return { version: 2, date: new Date().toISOString(), subject, title: `${title}${line ? `: ${line.slice(0, this.english ? 48 : 24)}` : ''}`, picture: this.stage.thumbnail(), at: safe.at, args: safe.args, calls: [...vm.calls], items: this.items, style: this.style, skipTo: this.skipTo, vars: vars.dump(0), stage: this.stage.save(), messages: this.messages.save(), sound: this.sound.save(), console: this.stage.console.save() };
  }
  async load(slot) {
    const s = read(`save${slot}`, null); if (!s) return; this.halt(); this.vars.load(0, s.vars); this.messages.restore(s.messages); await this.current(this.stage.restore(s.stage)); await this.stage.console.restore(s.console); this.sound.restore(s.sound);
    this.items = s.items; this.style = s.style; this.setSkip(s.skipTo); const vm = this.fresh(); vm.pc = s.at; vm.calls = s.calls; vm.stack = [...s.args]; vm.marks = [0]; this.start(vm);
  }
  // Marks a moment that can be saved while `work` waits.
  async savable(raw, work) { this.safe = { at: this.vm.at, args: raw }; try { return await work(); } finally { this.safe = null; } }

  // ---- What the script asks for.
  text(text) {
    const s = this.translate(text); if (!s) return; // the English of a line in several pieces is all in the first
    if (this.fast) { this.messages.print(s, 0, () => {}); return this.sleep(12); }
    return this.wait(done => this.messages.print(s, this.settings.speed * TICK / (this.english ? 2 : 1), done), { click: true });
  }
  option(text) { return this.english ? this.translation.choices[text] ?? text : text; }
  result(v) { this.vars.write(0, 'int', RESULT, v); }
  choose(v) { this.vars.write(0, 'int', CHOICE, v); }
  async command(id, raw) {
    const { vm, vars, stage, messages, sound } = this, a = raw.map(x => vm.value(x)), still = () => vm === this.vm && !vm.stopped, put = v => vars.write(raw[0].scope, 'string', raw[0].at, v);
    switch (id) {
      // Text windows
      case 0x1002: messages.clear(); return;
      case 0x1005: messages.window.spacing = a[0]; messages.style(messages.window); return;
      case 0x100a: return this.text(a[0]); // a word inside a line, such as MAGI
      case 0x100e: messages.window.size = a[0]; messages.style(messages.window); return;
      case 0x100f: messages.window.color = a[0]; messages.style(messages.window); return;
      case 0x1011: messages.place(a[0], a[1], a[3]); return;
      case 0x1020: messages.current = a[0]; return;
      case 0x1022: messages.open(false); return;
      case 0x1040: messages.turn(false); return;
      case 0x1041: messages.turn(true); return;
      case 0x1082: messages.log = []; return; // a new scene starts a new history
      case 0x1103: await this.savable(raw, () => this.pause()); return;
      case 0x1104: await this.savable(raw, () => this.pause()); messages.add(messages.window, '\n'); messages.record('\n', true); return;
      case 0x1105: await this.savable(raw, () => this.pause()); messages.clear(); return;
      case 0x1108: messages.window.prompt = a; return;
      case 0x1101: return this.sleep(a[0], { click: true });
      case 0x1106: this.setSkip(a[0]); return;
      case 0x1109: this.setSkip(null); return;
      // Pictures
      case 0x1501: { this.meet(a[1]); const ms = await stage.show(a[0], a[1], a[2], a[3], a[4], still); if (!still()) return never(); if (ms && !(a[5] & 1)) await this.change(ms); return; }
      case 0x1502: { const ms = stage.hide(a[0], a[1]); if (ms && !(a[2] & 1)) await this.change(ms); return; }
      case 0x150a: { const ms = stage.move(a[0], { x: a[1], y: a[2] }, a[3]); if (!(a[4] & 1)) await this.change(ms); return; }
      case 0x150b: { const ms = stage.move(a[0], { x: a[1], y: a[2], w: a[3], h: a[4], percent: !!(a[6] & 8) }, a[5]); if (!(a[6] & 1)) await this.change(ms); return; }
      case 0x150e: stage.layer(a[0]).bind = { window: a[1], on: !!a[2] }; return;
      case 0x1581: stage.effects.set(a[0], { type: a[1], ms: a[2] }); return;
      case 0x15c0: stage.preset.set(a[0], a[1]); return;
      case 0x1901: { const [count = 2, ms = 100, size = 40, angle = 90] = a, total = count * ms; if (!stage.calm) stage.shaking = { start: performance.now(), count, period: ms, size, angle: angle * Math.PI / 180 }; return this.sleep(total, { click: true }); }
      case 0x16a2: this.rect = a; return;
      case 0x16a0: return this.movie(a[0]);
      // Sound
      case 0x1601: sound.effect(a[1].startsWith('!') ? 'ui' : a[0], a[1]); return; // the system's own sounds share a channel with the menus, not with the scene's effects
      case 0x1602: sound.stop(`se${a[0]}`); return;
      case 0x1605: await this.wait(done => { sound.ended(`se${a[0]}`).then(done); }, { click: true }); if (still()) sound.stop(`se${a[0]}`); return;
      case 0x1620: { const clip = this.voices[parseInt(a[0], 10)]; if (clip && !this.fast) sound.play('voice', 'voice', `VOICE/${clip}.adx`); else sound.stop('voice'); return; }
      case 0x1621: await this.wait(done => { sound.ended('voice').then(done); }, { click: true }); if (still()) sound.stop('voice'); return;
      case 0x1681: sound.music(a[0]); return;
      case 0x1682: { const [flags = 0, ms = 500] = a, fade = flags & 2 ? ms : 0, playing = sound.playing.has('music'); sound.stop('music', fade); return playing && !(flags & 4) ? this.sleep(fade) : undefined; }
      // Strings
      case 0x1801: put(a[1]); return;
      case 0x1802: this.result(a[0] === a[1] ? 0 : 1); return;
      case 0x1803: this.result(a[0].length); return;
      case 0x1804: put(''); return;
      case 0x1805: put(a[0] + a[1]); return;
      case 0x1807: { let i = 2; put(String(a[1]).replace(/%(0?)(\d*)([ds])/g, (_, zero, width) => String(a[i++] ?? '').padStart(+width || 0, zero || ' '))); return; }
      // Story choices
      case 0x1186: this.items = []; return;
      case 0x1187: this.items.push({ value: a[0], text: this.option(a[1]) }); return;
      case 0x118f: this.items.push({ jump: a[0], text: this.option(a[1]) }); return;
      case 0x119b: this.style ??= 6; { const f = stage.parse(a[0]).index; if (f % 3 === 0) this.style = f; } return;
      case 0x1188: {
        this.setFast(false); const pick = this.items[await this.savable(raw, () => this.screens.choice(this.items, this.style))]; this.items = [];
        if (pick.jump !== undefined) vm.jump(pick.jump); else this.choose(pick.value); return;
      }
      case 0xe000: return this.request(raw, ...a);
      default: if (!this.unknown.has(id)) { this.unknown.add(id); console.debug(`Ignored command ${id.toString(16)}`, a); }
    }
  }
  async change(ms) { await this.sleep(ms); if (this.fast) this.stage.finish(); }

  // An event picture on screen joins the album.
  meet(file) { const key = !file.startsWith('<') && Art.key(file.split(';')[0]); if (this.album.unlocks.has(key)) this.album.seen.add(key); }

  // Screens drawn by the console program rather than by the script. Requests that only create or destroy one need nothing here.
  async request(raw, n, arg, card) {
    const { vars, screens } = this, { cards, story, gauges, result, chartScreen } = this.stage.console, parts = this.stage.console; if ([102, 112, 122, 142, 162, 172, 182, 202, 222].includes(n)) this.setFast(false);
    switch (n) {
      // Where to go next
      case 101: return cards.open(!arg);
      case 102: {
        // Out of moves the only card left is the one that ends the game, so the autosave keeps the move before it.
        await parts.ready(cards, story, gauges);
        const r = await this.savable(raw, () => { this.point = this.moment(); if (!vars.get('$game_over')) this.store(AUTO, this.point); if (!vars.get('$get_card_num')) this.store(CHAPTER, this.point); return screens.cards(); }); vars.set('$select_card_result', r.result ?? 0); if (r.card) { vars.set('$select_card_no', r.card); vars.set('$te', r.left); } return;
      }
      case 103: case 104: cards.close(); return;
      case 105: return parts.rest(cards);
      case 107: cards.reset(); return;
      case 108: cards.hidden = !!arg; return;
      // Chapter result
      case 111: return result.open();
      case 112: await parts.ready(result, story); this.choose(await this.savable(raw, () => { this.point = this.moment(); this.store(AUTO, this.point); return screens.result(); })); return;
      case 113: case 114: result.close(0.1); return;
      case 115: return parts.rest(result);
      // Scenario chart
      case 121: return chartScreen.open();
      case 122: { const { chapter } = await screens.chart(); if (chapter) vars.set('$chart_chapter', chapter); this.result(chapter ? 1 : 0); return; }
      case 123: case 124: chartScreen.close(0.05); return;
      case 125: return parts.rest(chartScreen);
      // Relationship gauges
      case 131: return gauges.open(!!arg);
      case 132: gauges.change(); return;
      case 133: case 134: gauges.close(0.025); return;
      case 135: return parts.rest(gauges);
      // Story map
      case 151: return story.open(!!arg, card === 1);
      case 152: story.change(arg === 2 ? card : 0); return;
      case 153: case 154: story.close(0.1); return;
      case 155: return parts.rest(story);
      case 156: story.reset(); story.forget(); return;
      case 157: story.hidden = !!arg; return;
      // Title, Extra and options
      case 142: this.choose(await screens.title(arg)); return;
      case 162: await screens.settings(); return;
      case 172: await screens.album(); return;
      case 181: this.extra = !!arg; return;
      case 182: this.choose(await screens.mode(this.extra)); return;
      case 191: this.stage.slide(true); return;
      case 192: case 193: this.stage.slide(false); return;
      case 194: return this.change(this.stage.sliding);
      // Questions: 0 go back to the title, 1 save the system data, 2 really not?
      case 201: this.question = ['title', 'system', 'warn'][arg]; return;
      case 202: this.choose(await screens.box(this.question)); return;
      // Saving and loading: 0 reads the system data, 1 writes it, 2 loads a game, 3 saves one. Picking a game to load starts it right there.
      case 221: this.saving = arg; return;
      case 222: if (this.saving === 0) this.readSystem(); else if (this.saving === 1) this.writeSystem(); else await screens.row(this.saving === 3); this.result(0); return;
    }
  }
  async movie(file) {
    const name = Art.key(file), v = $('movie'), [x, y, w, h] = this.rect ?? [0, 0, 640, 448]; for (const [k, n] of Object.entries({ x, y, w, h })) v.style.setProperty(`--${k}`, n);
    v.src = `assets/movie/${name}.mp4`; v.volume = this.sound.level.music ** 2; v.hidden = false;
    await this.wait(done => { v.onended = done; v.onerror = () => { console.warn(`Movie ${name} could not be played`); done(); }; v.play().catch(e => { if (e.name !== 'AbortError') { console.warn(e.message); done(); } }); return () => { v.onended = v.onerror = null; v.pause(); v.hidden = true; v.removeAttribute('src'); v.load(); }; }, { click: true });
  }
}

// ---- Page.
const file = async (name, as = 'json') => { const r = await fetch(`data/${name}`); if (!r.ok) throw new Error(`data/${name} is missing`); return r[as](); };
const data = Promise.all([file('SOE.G2', 'arrayBuffer'), file('vars.json'), file('images.json'), file('voices.json'), file('map.json'), file('places.json'), file('album.json'), file('chart.json'), file('en.json').catch(() => null), document.fonts.load('24px "Game letters"', 'あ').catch(e => console.warn(`The game's lettering could not be read: ${e.message}`))]);
const begin = $('begin');
try {
  const [script, table, images, voices, map, places, album, chart, translation] = await data; begin.disabled = false; begin.textContent = 'Start'; begin.focus({ focusVisible: false });
  begin.onclick = () => {
    $('intro').remove(); $('stage').inert = false; $('tools').inert = false; const game = window.game = new Game({ script, table, images, voices, map, places, album, chart, translation }); const fromKeys = new Set(); $('next').focus({ preventScroll: true });
    $('next').onclick = () => { if (game.fast) game.setFast(false); game.next(); };
    $('text').onclick = () => { if (getSelection().isCollapsed) $('next').click(); }; $('movie').onclick = () => game.next();
    $('auto').onclick = () => game.setAuto(!game.auto); $('skip').onclick = () => game.setFast(!game.fast); $('scene').onclick = () => game.skipScene(); $('log').onclick = () => game.screens.history(); $('hide').onclick = () => game.hideText();
    $('save').onclick = () => game.screens.saves('save'); $('load').onclick = () => game.screens.saves('load'); $('options').onclick = () => game.screens.options();
    // After a mouse or touch press, hand the keyboard back to the story.
    $('tools').addEventListener('click', e => { if (e.detail && !document.querySelector('dialog[open]') && !document.querySelector('.screen')) $('next').focus({ preventScroll: true }); });
    const full = $('full'); full.hidden = !document.fullscreenEnabled; full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); document.onfullscreenchange = () => { full.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; };
    $('problem-title').onclick = () => game.toTitle();
    const reading = e => game.stage.prompt && !document.querySelector('.screen, dialog[open]') && !e.ctrlKey && !e.metaKey && !e.altKey;
    $('stage').addEventListener('wheel', e => { if (e.deltaY < -20 && reading(e)) game.screens.history(); }, { passive: true });
    addEventListener('keydown', e => {
      if (reading(e) && (e.key === 'PageUp' || e.key === 'ArrowUp')) { e.preventDefault(); game.screens.history(); return; }
      if (reading(e) && (e.key === 'h' || e.key === 'H') && !e.repeat) { game.hideText(); return; }
      if (e.key === 'Control' && !e.repeat && !document.querySelector('dialog[open]')) { fromKeys.add('Control'); game.setFast(true); } else if (fromKeys.size && e.key !== 'Control') { fromKeys.clear(); game.setFast(false); }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === document.body) { e.preventDefault(); $('next').click(); }
    });
    addEventListener('keyup', e => { if (e.key === 'Control' && fromKeys.delete('Control')) game.setFast(false); }); addEventListener('blur', () => { if (fromKeys.delete('Control')) game.setFast(false); });
    game.start(game.fresh('START'));
  };
} catch (e) { begin.hidden = true; $('intro-note').textContent = `The game files could not be read: ${e.message}. Start the page with web/serve.mjs, and see web/README.md if files are missing.`; }
