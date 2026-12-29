// Connects the script to the picture, text, sound and menus.
import { Script, VM, Vars, RESULT, CHOICE, strings } from './vm.js';
import { Art, Reel, picture } from './art.js';
import { Stage, TICK } from './stage.js';
import { Messages } from './messages.js';
import { Sound, fromPercent, voiceFile } from './sound.js';
import { Console } from './console.js';
import { Screens, PAUSE, plate } from './screens.js';
import { now, after, hold } from './clock.js';
import { ready } from './front.js';
import { phone, landscape, gestures } from './phone.js';
import { Prefetcher } from './prefetch.js';
import { ASKS } from './lookahead.js';
import { setIcon } from './icon.js';
import { Story } from './flow.js';
import { Memory } from './memory.js';
const $ = id => document.getElementById(id), STORE = 'soe.';
const AUTO = 0, CHAPTER = 10; // saves the game makes itself: at every map, and at the first map of a chapter
const SLOTS = Array.from({ length: 20 }, (_, i) => (i % 10 ? i : 20 + i / 10)); // where the player's 20 slots are kept: 0 and 10 were taken, so those two went to 20 and 21
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(STORE + key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(STORE + key, JSON.stringify(value)); return null; } catch { return 'full'; } }; // null once written
const never = () => new Promise(() => {});
const TONGUES = [['en', 'ENGLISH TEXT'], ['es', 'SPANISH TEXT'], ['ja', 'JAPANESE TEXT']]; // the story's languages, each with the plate that switches to it: the pause menu offers the next one
const OWN = { start: 'Start of chapter', autosave: 'Autosave', full: 'This browser has no room left for saves.', quiet: 'Nothing has been said in this scene yet.' }; // the player's own words on its screens, in English for Japanese too
const WORDS = { en: { chapter: 'Chapter', prologue: 'Prologue', end: 'Finished', ...OWN }, es: { chapter: 'Capítulo', prologue: 'Prólogo', end: 'Terminado', start: 'Inicio del capítulo', autosave: 'Autoguardado', full: 'Este navegador ya no tiene espacio para guardar partidas.', quiet: 'Todavía no se ha dicho nada en esta escena.' }, ja: { chapter: 'Chapter', prologue: 'Prologue', end: '終了', ...OWN } }; // in the title of a save, and on the player's screens
const UNDER = ['next', 'text', 'screens', 'corner']; // what the pause menu covers
// Chrome hands Escape to the page in full screen when asked, so that it opens the menu; holding it down still leaves full screen.
let keepFull = false; // the player wants full screen: a phone that has left it by itself (the back gesture, another app) takes it back at the next touch
// In the game's own apps (desktop/, android/), which say so in the browser's name: they open on the game itself, with its sound, as the
// other two games' apps do. The Android app holds the whole screen, in landscape, itself.
const inApp = /\bSecretOfEvangelionApp\//.test(navigator.userAgent);
const fullScreen = async () => {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    if (document.fullscreenEnabled) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (!phone) await navigator.keyboard?.lock?.(['Escape']); } // Chrome on Android never answers that lock
  } catch (e) { console.warn(e.message); }
  if (phone) await landscape(); // only a full-screen page may turn the screen
};

class Game {
  constructor({ script, table, images, voices, map, places, album, chart, translations }) {
    Object.assign(this, { translations, voices, waits: new Set(), era: 0, fast: false, auto: false, items: [], skipTo: null, unknown: new Set(), settings: { speed: 2, language: 'en', askSkip: true, ...read('settings', {}) } });
    this.script = new Script(script); this.vars = new Vars(table); this.initial = this.vars.dump(0); this.album = { list: album, unlocks: new Set(album.map(a => a[0])), seen: new Set() }; this.readSystem();
    this.story = new Story(this.script, this.vars); this.memory = new Memory(this.story.lines); // the flowchart's chapters and scenes, and what has been read (flow.js, memory.js)
    this.art = new Art({ ...images, PAUSE }, { en: translations.en?.art, es: translations.es?.art }); this.messages = new Messages($('text')); this.stage = new Stage($('picture'), this.art, n => this.messages.on(n)); this.stage.console = new Console(this, map, chart); this.screens = new Screens($('screens'), this, places); this.overlay = new Screens($('pause'), this, places, true); this.speak(this.settings.language);
    this.sound = new Sound(this.settings.levels); const calm = matchMedia('(prefers-reduced-motion: reduce)'); const set = () => { this.stage.calm = calm.matches; }; set(); calm.onchange = set;
    const clip = path => this.sound.clip(path), wanted = need => !(need.kind === 'voice' && this.fast) && need.name !== this.sound.playing.get('music')?.path; // fast-forward plays no voices, and music already playing goes on
    this.prefetch = new Prefetcher({ script: this.script, voices }, { picture: name => this.art.load(name), voice: clip, effects: clip, music: clip }, wanted);
    this.stage.onShow = file => { if (file) this.prefetch.took('picture', Art.key(file)); }; this.sound.onPlay = (kind, path) => this.prefetch.took(kind, path);
  }
  // ---- Loading ahead. What the script will show and play next loads while the player reads or chooses (prefetch.js).
  // It looks from the command `vm` stands in, whose arguments are `raw`, or with none from its next step. Where the player decides or has just decided (`asks`) it always looks again, unless fast-forward hurries on.
  ahead(raw, asks = false, vm = this.vm) { if (vm) this.prefetch.ahead(vm, raw, asks && !this.fast, () => ({ vars: this.vars.copy(), items: [...this.items], preset: new Map(this.stage.preset) })); }
  // ---- Language. The story runs from the Japanese script; data/en.json and data/es.json hold the English and the Spanish for every text, by its place in that script.
  // Each also lists the pictures and movies redrawn with its lettering. Where Spanish has none of its own, it shows the English one.
  get translation() { return this.translations[this.settings.language]; } // none for Japanese, or when the file is missing
  get tongue() { return this.translation ? this.settings.language : 'ja'; }
  speak(language) { this.settings.language = language; this.messages.latin = !!this.translation; this.art.tongue = this.tongue; for (const id of ['text', 'screens', 'pause']) $(id).lang = this.tongue; this.retell(); for (const item of this.items) if (item.raw !== undefined) item.text = this.option(item.raw); this.screens.relabel(); this.corner(); }
  get words() { return WORDS[this.tongue]; }
  translate(text, at = this.vm.at) { return this.translation?.text[at.toString(16).padStart(6, '0')] ?? text; }
  retell() { this.messages.retell((raw, at) => this.translate(raw, at)); }
  remember() { this.settings.levels = this.sound.level; write('settings', this.settings); }
  // System data outlives a game: finished chapters, scenes seen and album pictures. It is written with every save, and read again when the script starts over.
  readSystem() { const s = read('system', null); if (s) this.vars.load(1, s); this.album.seen = new Set(read('album', [])); }
  writeSystem() { return write('album', [...this.album.seen]) ?? write('system', this.vars.dump(1)); }
  // The options screen works in steps: the one nearest to a setting, and choosing one.
  step({ kind, steps }) { const now = kind === 'speed' ? this.settings.speed : this.sound.level[kind], far = steps.map(v => Math.abs((kind === 'speed' ? v : fromPercent(v)) - now)); return far.indexOf(Math.min(...far)); }
  choose_({ kind, steps }, i) { if (kind === 'speed') this.settings.speed = steps[i]; else this.sound.volume(kind, fromPercent(steps[i])); if (kind === 'music') $('movie').volume = this.sound.level.music ** 2; this.remember(); }

  // ---- Waiting. Everything the script waits for goes through here, so clicks, fast-forward and loading can end it. `line` marks a line being written.
  wait(start, { click = false, fast = true, line = false } = {}) {
    return new Promise(resolve => {
      const w = { click, fast, line, over: false, done: () => { if (w.over) return; w.over = true; this.waits.delete(w); w.stop?.(); resolve(); } };
      this.waits.add(w); w.stop = start?.(w.done); if (w.over) w.stop?.(); else if (fast && this.fast) after(12, w.done);
    });
  }
  sleep(ms, options) { return ms > 0 ? this.wait(done => after(ms, done), options) : undefined; }
  next() { this.hiding = false; if (this.messages.away) { this.hideText(false); return; } for (const w of [...this.waits]) if (w.click) w.done(); }
  // While a line waits, the original can hide its window to show the picture, or look back through the history.
  // Asked for while a line is still being written, the line is finished first.
  hideText(away = !this.messages.away) {
    const { prompt } = this.stage; if (away) this.setFast(false); if (away && !prompt) { this.next(); this.hiding = true; return; } this.hiding = false; this.messages.hide(away); if (prompt) prompt.away = away; if (!away) this.resume();
  }
  setFast(on) { if (!on) this.skipping = false; if (this.fast === on) return; if (on && this.messages.away) this.hideText(false); this.fast = on; this.showMode(); $('text').ariaLive = on ? 'off' : 'polite'; if (on) { this.sound.stop('voice'); for (const w of [...this.waits]) if (w.fast) w.done(); } }
  setAuto(on) { this.auto = on; this.showMode(); this.resume(); }
  // While the story runs by itself, a lit plate in the corner says so; pressing it ends that.
  showMode() { const b = $('mode'), name = this.fast ? 'FAST FORWARD' : 'AUTO'; b.hidden = !this.fast && !this.auto; b.firstChild.src = this.plateArt(name, 1); b.ariaLabel = this.fast ? 'Stop fast-forward' : 'Stop auto'; }
  // The plates in the corner are the pause menu's own, in the language chosen.
  plateArt(name, lit) { const file = PAUSE.f[plate(name, lit)][0]; return picture(file, this.art.folder(file)); }
  corner() { const [normal, lit] = $('menu').children; normal.src = this.plateArt('PAUSE', 0); lit.src = this.plateArt('PAUSE', 1); if (!$('mode').hidden) this.showMode(); }
  resume() { this.autoTimer?.(); }
  // The story's text has started after another screen: the way into the pause menu shows itself in the corner for 3 seconds. `telling` lasts until the next screen.
  tell() {
    if (this.telling) return; this.telling = true; const { classList } = $('corner'); classList.add('telling', 'awake'); clearTimeout(this.asleep); this.asleep = setTimeout(() => classList.remove('awake'), 3000);
  }
  hush() { this.telling = false; clearTimeout(this.asleep); $('corner').classList.remove('telling', 'awake'); }
  // A line is on screen: wait for a click, or in auto mode for the voice plus time to read.
  async pause() {
    const w = this.messages.window, [, , x, y] = w.prompt, text = w.runs.map(r => r.text).join(''); if (text && this.messages.shown) this.tell(); // a loaded game starts here, with its line already written
    this.stage.prompt = { x, y, reel: null }; if (this.hiding) this.hideText(true);
    const prompt = this.stage.prompt; this.art.load('W_MWAIT').then(s => { prompt.reel = new Reel(s, 0); });
    await this.wait(done => {
      let stop; this.autoTimer = () => { stop?.(); if (this.auto) this.sound.ended('voice').then(() => { stop?.(); stop = after(600 + 45 * text.length, () => this.auto && !this.messages.away && !document.querySelector('dialog[open]') && done()); }); }; this.autoTimer();
      return () => { stop?.(); this.autoTimer = null; };
    }, { click: true });
    if (this.stage.prompt !== prompt) return; if (this.messages.away) this.hideText(false); this.stage.prompt = null;
  }

  // ---- The pause menu. While it is open the story's time stands still, with its voices, effects and videos, and the script waits at `gate`. The music plays on.
  get paused() { return !!this.gate; }
  async pauseMenu() {
    if (this.gate || this.pausing || document.querySelector('dialog[open]')) return; this.pausing = true; const { era } = this, hurried = this.fast; if (hurried) this.setFast(false); if (this.messages.away) this.hideText(false);
    // Saving works where the game waits for the player. A line still being written is finished first, and fast-forward gets a moment to reach the next stop.
    for (let i = 0; i < 12 && !this.canSave(); i++) { const lines = [...this.waits].filter(w => w.line); if (!lines.length && !hurried) break; for (const w of lines) w.done(); await new Promise(f => setTimeout(f, 16)); }
    this.pausing = false; if (era !== this.era) return; let moment = this.canSave() ? this.moment() : null, from = document.activeElement;
    this.gate = new Promise(f => { this.open = f; }); hold(true); this.sound.hold(true); this.frozen = [...document.querySelectorAll('#stage video')].filter(v => !v.paused); for (const v of this.frozen) v.pause();
    for (const id of UNDER) $(id).inert = true; this.from = $('screens').contains(from) ? from : null; $('pause').classList.add('open'); this.sound.click(12);
    try {
      for (let at = 0; ;) { const items = this.pauseItems(moment), answer = await this.overlay.pause(items, at); at = answer.at; if (!answer.item) continue; const { stay, go } = answer.item; if (!stay) { this.unpause(); go?.(); return; } const said = this.tongue; await stay(); if (era !== this.era) return; if (moment && said !== this.tongue) moment = this.moment(); } // a save made now is in the new language
    } catch (e) { if (era !== this.era) return; console.error(e); this.unpause(); this.trouble(`The pause menu could not open: ${e.message}. See README.md in the repository root if files are missing.`); }
  }
  // `stay` comes back to the menu afterwards; `go` happens once the story runs again.
  pauseItems(moment) {
    const { overlay } = this, tongues = TONGUES.filter(([t]) => t === 'ja' || this.translations[t]), [tongue, plateOf] = tongues[(tongues.findIndex(([t]) => t === this.tongue) + 1) % tongues.length]; return [
      { name: 'RESUME' }, { name: this.auto ? 'STOP AUTO' : 'START AUTO', go: () => this.setAuto(!this.auto) }, { name: 'FAST FORWARD', go: () => this.setFast(true) }, { name: 'SKIP SCENE', off: this.skipTo === null, go: () => this.skipScene() },
      { name: 'TEXT LOG', stay: () => overlay.history() }, { name: 'HIDE TEXT', off: !this.messages.shown, go: () => this.hideText(true) },
      { name: this.settings.askSkip ? 'HIDE SKIP PROMPT' : 'SHOW SKIP PROMPT', stay: () => this.askSkips(!this.settings.askSkip) },
      { name: 'SAVE', off: !moment, stay: () => overlay.row(true, moment) }, { name: 'LOAD', stay: () => overlay.row(false) }, { name: 'OPTION', stay: () => overlay.settings() },
      ...(tongues.length > 1 ? [{ name: plateOf, stay: () => { this.speak(tongue); this.settings.languageChosen = true; this.remember(); } }] : []),
      ...(document.fullscreenEnabled ? [{ name: document.fullscreenElement ? 'WINDOW' : 'FULL SCREEN', stay: () => { keepFull = !document.fullscreenElement; fullScreen(); } }] : []), // not waited for: some browsers never answer, and the plate changes with the page
      { name: 'OPENING MOVIE', stay: () => overlay.film(this.video('EVA_OP'), 'Opening movie') },
      this.replaying ? { name: this.replaying.cut ? 'BACK TO CUT CONTENT' : 'BACK TO FLOWCHART', stay: () => this.endReplay() } : { name: 'BACK TO TITLE', ask: 'title', stay: () => this.toTitle() },
    ];
  }
  // Lets the story go on. `cut` is for when another game or the title follows instead: then the old scene ends here, and its script never gets past the gate.
  unpause(cut = false) {
    if (!this.gate) return; if (!cut && !this.settings.askSkip) this.unask?.(); this.gate = null; if (cut) this.sound.cut(); hold(false); this.sound.hold(false); if (!cut) { for (const v of this.frozen) v.play().catch(() => {}); this.open(); }
    $('pause').classList.remove('open'); $('pause').replaceChildren(); for (const id of UNDER) $(id).inert = false; if (!cut && this.from?.isConnected) this.from.focus({ preventScroll: true }); else $('next').focus({ preventScroll: true, focusVisible: false }); // the whole picture is the button, so a ring says nothing
  }

  // ---- Running the script.
  trouble(text) { $('problem').hidden = false; $('problem-text').textContent = text; }
  start(vm) {
    this.vm = vm; $('problem').hidden = true; this.ahead(null, true);
    vm.run().then(() => { if (vm === this.vm && this.replaying) this.endReplay(); }) // a scene read again has returned
      .catch(e => { if (vm !== this.vm) return; console.error(e); this.trouble(`The story stopped at ${vm.at?.toString(16)}: ${e.message}`); });
  }
  fresh(label) { const gated = work => (this.gate ? this.gate.then(work) : work()), vm = new VM(this.script, this.vars, { text: s => gated(() => this.text(s)), command: (id, raw) => gated(() => { this.ahead(raw, false, vm); return this.command(id, raw); }), enter: name => this.enter(name) }); if (label) vm.goto(label); return vm; }
  // Every stop starts a new era. Screens and saves that were still loading pictures then must not appear any more.
  async current(job) { const { era } = this; try { const x = await job; return era === this.era ? x : never(); } catch (e) { if (era !== this.era) return never(); throw e; } }
  halt() { this.hush(); this.unpause(true); this.release?.(); if (this.messages.away) this.hideText(false); this.hiding = false; this.era++; if (this.vm) this.vm.stopped = true; for (const w of this.waits) { w.over = true; w.stop?.(); } this.waits.clear(); this.safe = null; this.setFast(false); this.declined = false; this.unvoiced = null; $('screens').replaceChildren(); this.setSkip(null); this.items = []; this.prefetch.clear(); }
  clean() { this.sound.silence(); this.stage.clear(); this.messages.windows.forEach(w => this.messages.clear(w)); this.messages.turn(false); this.messages.pages = []; }
  // The title's script leaves the message windows as the last scene had them, which on the console is never the middle of one. So the
  // program's own start-up routine for them (Platform_Start) runs first, and returns to the title's.
  toTitle() { this.halt(); this.forgetReplay(); this.clean(); const vm = this.fresh('TitleStart'); vm.calls.push(vm.pc); vm.goto('Platform_Start'); this.start(vm); }
  // Puts a save or a scene in place of what was playing, which ends first. If that fails, as when a picture does not load, nothing would
  // be left on the screen to go on from, so a message says so.
  async replace(what, work) {
    this.halt(); const { era } = this;
    try { await work(); } catch (e) { if (era !== this.era) return; console.error(e); this.trouble(`${what} could not be opened. Check the connection and try again. (${e.message})`); }
  }
  setSkip(at) { this.skipTo = at; }
  skipScene() { if (this.skipTo === null) return; const at = this.skipTo; this.setSkip(null); this.stage.console.gauges.close(0.025); this.sound.stop('voice'); this.vm.jump(at); this.ahead(null, true); for (const w of [...this.waits]) w.done(); }

  // ---- Reading a scene again, picked on the flowchart (screens.js). The scene plays from its label in the state it started in when it was
  // played (Memory), or for one played before that state was kept, in a new game's at its place in the chapter. It ends where it returns to
  // the map. What it changed is then forgotten, and the title's script starts again: the title and the Extra menu let it through to the
  // flowchart, at the same scene. Nothing can be saved meanwhile.
  async replay(card) {
    const { label, chapter, stage } = this.story.cards.get(card), start = await this.current(this.memory.get(card)), kept = [this.vars.dump(0), this.vars.dump(1)];
    await this.replace('The scene', async () => {
      this.clean(); this.replaying = { card, kept };
      if (start?.frames) await this.current(this.stage.lay(start.frames)); else await this.windowsOn(); // the window frames as the scene found them
      if (start) this.vars.load(0, start.vars); else { this.vars.load(0, this.initial); this.vars.set('$chapter', chapter); this.vars.set('$rootNo', this.story.chapterOf(chapter).route); this.vars.set('$card_pack', stage); }
      if (start?.messages) { this.messages.restore({ ...start.messages, windows: start.messages.windows.map(w => ({ ...w, runs: [] })) }); this.messages.turn(false); }
      if (start?.music) this.sound.play('music', 'music', start.music);
      this.style = start?.style ?? undefined; this.start(this.fresh(label));
    });
  }
  // A scene of Cut Content (cut.js) plays the same way: it has no card, and always starts as in a new game. Afterwards Cut Content opens again.
  async replayCut({ label, from, chapter, route }) {
    const kept = [this.vars.dump(0), this.vars.dump(1)];
    await this.replace('The scene', async () => {
      this.clean(); this.replaying = { cut: true, kept }; await this.windowsOn(); this.vars.load(0, this.initial); this.vars.set('$chapter', chapter); this.vars.set('$rootNo', route ?? this.story.chapterOf(chapter).route);
      this.style = undefined; const vm = this.fresh(label); if (from) vm.pc = from; this.start(vm);
    });
  }
  endReplay() { if (!this.replaying) return; if (this.replaying.cut) this.cutBack = true; else this.chartAt = this.replaying.card; this.toTitle(); } // before the title's script runs, which may reach the title at once
  // The windows as the program sets them when it starts, by its own routine: their frames, places, letters and colours.
  async windowsOn() { const vm = this.vm = this.fresh('Platform_Start'); await this.current(vm.run()); }
  forgetReplay() { if (!this.replaying) return; const [game, system] = this.replaying.kept; this.vars.load(0, game); this.vars.load(1, system); this.replaying = null; }
  // A scene starts (vm.js): the flowchart notes it, with what it needs to play it again as it was.
  enter(label) {
    const card = this.story.byLabel.get(label); if (card === undefined || this.replaying) return;
    this.memory.visit(card, { vars: this.vars.dump(0), music: this.sound.playing.get('music')?.path ?? null, messages: this.messages.save(), frames: this.stage.frames(), style: this.style ?? null });
  }
  seen(card) { const c = this.story.cards.get(card); return this.memory.scenes.has(card) || !!this.vars.get('@com_flag', c.own); } // also those the game's own system data marks, from before

  // ---- Saves hold the exact moment, so a game continues at the same line.
  canSave() { return !!this.safe && this.vm && !this.vm.stopped && !this.replaying; }
  slots(mine) { return [...SLOTS.map((n, i) => ({ n, label: `Slot ${i}` })), ...(mine ? [] : [{ n: CHAPTER, label: this.words.start, own: true }, { n: AUTO, label: this.words.autosave, own: true }])].map(s => ({ ...s, save: read(`save${s.n}`, null) })); }
  store(slot, moment) { return (write(`save${slot}`, moment) ?? this.writeSystem()) && this.words.full; }
  // The tutorial comes before the first chapter, though the script already counts it as that one. Nothing can be saved in the prologue.
  get tutorial() { const { labels } = this.script, { at } = this.safe; return at >= labels.get('TUTORIAL') && at < labels.get('PROLOGUE'); }
  moment() {
    const { vars, safe, vm, tongue } = this, words = WORDS[tongue], number = vars.table2('CHAPTER_DATA')[vars.get('$chapter') * 10 + 8], line = this.messages.window.runs.map(r => r.text).join('').replace(/\s+/g, ' ');
    const title = this.tutorial ? 'Tutorial' : this.translation?.titles[vars.get('$chapter')] || vars.table2('CHAPTER_SUB_TITLE')[vars.get('$chapter') * 4] || (number ? `${words.chapter} ${number}` : words.prologue);
    const subject = `${title}${vars.get('$chapter_end') ? `\n${words.end}` : ''}`;
    return { version: 2, date: new Date().toISOString(), tongue, subject, title: `${title}${line ? `: ${line.slice(0, this.translation ? 48 : 24)}` : ''}`, picture: this.stage.thumbnail(), at: safe.at, args: safe.args, calls: [...vm.calls], items: this.items, style: this.style, skipTo: this.skipTo, vars: vars.dump(0), stage: this.stage.save(), messages: this.messages.save(), sound: this.sound.save(), console: this.stage.console.save() };
  }
  async load(slot) {
    const s = read(`save${slot}`, null); if (!s) return;
    await this.replace('The save', async () => {
      this.forgetReplay(); this.chartAt = undefined; this.cutBack = false; this.vars.load(0, s.vars); this.messages.restore(s.messages); this.retell(); await this.current(this.stage.restore(s.stage)); await this.stage.console.restore(s.console); this.sound.restore(s.sound);
      this.items = s.items; this.style = s.style; this.setSkip(s.skipTo); const vm = this.fresh(); vm.pc = s.at; vm.calls = s.calls; vm.stack = [...s.args]; vm.marks = [0]; this.start(vm);
    });
  }
  // Marks a moment that can be saved while `work` waits.
  async savable(raw, work) { this.safe = { at: this.vm.at, args: raw }; this.ahead(raw, true); try { return await work(); } finally { this.safe = null; } }

  // ---- What the script asks for.
  // A line read before, in any game, when nothing hurries the story on, brings a question: skip to what is new? Yes fast-forwards until a
  // line not read yet, a choice or a screen that waits for the player; no asks no more until something new comes, or the next scene. The
  // third answer is no for good: the pause menu's SHOW SKIP PROMPT brings the question back, and its HIDE SKIP PROMPT does the same as that answer.
  // Skipping passes over the voice that comes just before a line; the first line not read yet gets its voice back.
  text(text) {
    const at = this.vm.at, voice = this.unvoiced; this.unvoiced = null;
    if (!this.memory.has(at)) { this.declined = false; if (this.skipping) { this.setFast(false); if (voice) this.sound.play('voice', 'voice', voiceFile(voice)); } }
    else if (this.settings.askSkip && !this.fast && !this.declined && !this.replaying && this.translate(text, at)) return this.offerSkip().then(go => (go ? this.say(text, at) : undefined));
    return this.say(text, at);
  }
  askSkips(on) { this.settings.askSkip = on; this.declined = false; this.remember(); }
  // Answers whether the line is still to be shown. The question may end without an answer: on fast-forward, from the pause menu or held,
  // or when the pause menu over it has turned these questions off (unpause), which go on from this line, or on skip scene and the rest,
  // which have moved the story elsewhere. The voice waits for the answer, and halt() lets it go too: another game or the title may follow
  // instead, and then no answer ever comes.
  async offerSkip() {
    const { vm, era } = this, pc = vm.pc; let held = true, no; this.sound.hold(true); const release = this.release = () => { if (held) { held = false; this.sound.hold(false); } };
    this.unask = () => { for (const w of [...this.waits]) if (w.fast) w.done(); }; try { no = await this.screens.box('skip'); } finally { release(); this.unask = null; }
    if (no === undefined) return vm === this.vm && era === this.era && vm.pc === pc;
    if (no === 2) this.askSkips(false); if (no) this.declined = true; else { this.setFast(true); this.skipping = true; } return true;
  }
  say(text, at) {
    const s = this.translate(text, at), from = { at, raw: text }; this.memory.mark(at); if (!s) { this.messages.put(s, from); return; } // the translation of a line in several pieces is all in the first
    this.tell();
    if (this.fast) { this.messages.print(s, 0, () => {}, from); return this.sleep(12); }
    return this.wait(done => this.messages.print(s, this.settings.speed * TICK / (this.translation ? 2 : 1), done, from), { click: true, line: true });
  }
  option(text) { return this.translation?.choices[text] ?? text; }
  result(v) { this.vars.write(0, 'int', RESULT, v); }
  choose(v) { this.vars.write(0, 'int', CHOICE, v); }
  async command(id, raw) {
    const { vm, vars, stage, messages, sound } = this, a = raw.map(x => vm.value(x)), still = () => vm === this.vm && !vm.stopped;
    if (strings(vars, id, raw, a)) return;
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
      case 0x1082: messages.pages = []; this.declined = false; return; // a new scene starts a new history
      case 0x1103: await this.savable(raw, () => this.pause()); return;
      case 0x1104: await this.savable(raw, () => this.pause()); messages.record(messages.add(messages.window, '\n'), true); return;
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
      case 0x1901: { const [count = 2, ms = 100, size = 40, angle = 90] = a, total = count * ms; if (!stage.calm) stage.shaking = { start: now(), count, period: ms, size, angle: angle * Math.PI / 180 }; return this.sleep(total, { click: true }); }
      case 0x16a2: this.rect = a; return;
      case 0x16a0: return this.movie(a[0]);
      // Sound
      case 0x1601: sound.effect(a[1].startsWith('!') ? 'ui' : a[0], a[1]); return; // the system's own sounds share a channel with the menus, not with the scene's effects
      case 0x1602: sound.stop(`se${a[0]}`); return;
      case 0x1605: await this.wait(done => { sound.ended(`se${a[0]}`).then(done); }, { click: true }); if (still()) sound.stop(`se${a[0]}`); return;
      case 0x1620: { const clip = this.voices[parseInt(a[0], 10)]; this.unvoiced = null; if (clip && !this.fast) sound.play('voice', 'voice', voiceFile(clip)); else { sound.stop('voice'); if (this.skipping) this.unvoiced = clip; } return; } // text() may play it after all
      case 0x1621: await this.wait(done => { sound.ended('voice').then(done); }, { click: true }); if (still()) sound.stop('voice'); return;
      case 0x1681: sound.music(a[0]); return;
      case 0x1682: { const [flags = 0, ms = 500] = a, fade = flags & 2 ? ms : 0, playing = sound.playing.has('music'); sound.stop('music', fade); return playing && !(flags & 4) ? this.sleep(fade) : undefined; }
      // Story choices
      case 0x1186: this.items = []; return;
      case 0x1187: this.items.push({ value: a[0], raw: a[1], text: this.option(a[1]) }); return;
      case 0x118f: this.items.push({ jump: a[0], raw: a[1], text: this.option(a[1]) }); return;
      case 0x119b: this.style ??= 6; { const f = stage.parse(a[0]).index; if (f % 3 === 0) this.style = f; } return;
      case 0x1188: {
        this.setFast(false); const at = vm.at, i = await this.savable(raw, () => this.screens.choice(this.items, this.style)), pick = this.items[i]; this.items = []; this.memory.pick(at, i); // for the flowchart
        if (pick.jump !== undefined) vm.jump(pick.jump); else this.choose(pick.value); this.ahead(null, true, vm); return;
      }
      case 0xe000: { await this.request(raw, ...a); if (ASKS.includes(a[0])) this.ahead(null, true, vm); return; } // looks again from the answer
      default: if (!this.unknown.has(id)) { this.unknown.add(id); console.debug(`Ignored command ${id.toString(16)}`, a); }
    }
  }
  async change(ms) { await this.sleep(ms); if (this.fast) this.stage.finish(); }

  // An event picture on screen joins the album.
  meet(file) { const key = !file.startsWith('<') && Art.key(file.split(';')[0]); if (this.album.unlocks.has(key)) this.album.seen.add(key); }

  // Screens drawn by the console program rather than by the script. Requests that only create or destroy one need nothing here.
  async request(raw, n, arg, card) {
    const { vars, screens } = this, { cards, story, gauges, result, chartScreen } = this.stage.console, parts = this.stage.console;
    if (this.replaying && ASKS.includes(n)) { this.endReplay(); return never(); } // a scene read again that leads on to the map, the title or a save ends there
    if (ASKS.includes(n)) { this.setFast(false); this.ahead(raw, true); }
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
  video(name) { const own = this.translation && [this.tongue, 'en'].find(t => this.translations[t]?.movies?.includes(name)); return `assets/movie/${own ? `${own}/` : ''}${name}.mp4`; } // its own lettering, else the English, else the original
  async movie(file) {
    if (!this.memory.has(this.vm.at) && this.skipping) this.setFast(false); this.memory.mark(this.vm.at); // skipping what was read stops for a movie not seen
    const name = Art.key(file), v = $('movie'), [x, y, w, h] = this.rect ?? [0, 0, 640, 448]; for (const [k, n] of Object.entries({ x, y, w, h })) v.style.setProperty(`--${k}`, n);
    v.src = this.video(name); v.volume = this.sound.level.music ** 2; v.hidden = false;
    await this.wait(done => { v.onended = done; v.onerror = () => { console.warn(`Movie ${name} could not be played`); done(); }; v.play().catch(e => { if (e.name !== 'AbortError') { console.warn(e.message); done(); } }); return () => { v.onended = v.onerror = null; v.pause(); v.hidden = true; v.removeAttribute('src'); v.load(); }; }, { click: true });
  }
}

// ---- Page.
const file = async (name, as = 'json') => { const r = await fetch(`data/${name}`); if (!r.ok) throw new Error(`data/${name} is missing`); return r[as](); };
const fonts = ['500 21px Inter', '500 22px "Noto Sans JP"'].map(font =>
  document.fonts.load(font, 'Aあ').catch(e => console.warn(`Could not load ${font}: ${e.message}`)));
const data = Promise.all([file('SOE.G2', 'arrayBuffer'), file('vars.json'), file('images.json'), file('voices.json'), file('map.json'), file('places.json'), file('album.json'), file('chart.json'), ...['en.json', 'es.json'].map(name => file(name).catch(() => null)), ...fonts]);
setIcon().catch(() => {}); // Misato's face as the page's icon (icon.js)
const begin = $('begin');
try {
  const [script, table, images, voices, map, places, album, chart, en, es] = await data;
  const languages = TONGUES.map(([t]) => t).filter(t => t === 'ja' || { en, es }[t]), wished = $('intro').lang; // the main page's: the one chosen last, or the browser's (index.html)
  ready(languages, languages.includes(wished) ? wished : languages[0], language => write('settings', { ...read('settings', {}), language, languageChosen: true }));
  begin.onclick = () => {
    if (phone && !inApp) { keepFull = true; fullScreen(); } // first, while the browser still counts this as the tap; not waited for, as some browsers never answer
    write('settings', { ...read('settings', {}), language: $('intro').lang }); // the story starts in the main page's language, even one only guessed, which stays a guess (index.html)
    $('intro').remove(); $('stage').inert = false; const game = window.game = new Game({ script, table, images, voices, map, places, album, chart, translations: { en, es } }); const fromKeys = new Set(); $('next').focus({ preventScroll: true });
    $('next').onclick = () => { if (game.fast) game.setFast(false); game.next(); };
    $('text').onclick = () => { if (getSelection().isCollapsed) $('next').click(); }; $('movie').onclick = () => game.next();
    $('problem-title').onclick = () => game.toTitle(); document.onfullscreenchange = () => game.overlay.again?.();
    // The corner. A press there leaves the keyboard with the story.
    $('corner').onmousedown = e => e.preventDefault(); $('menu').onclick = () => game.pauseMenu(); $('mode').onclick = () => { if (game.fast) game.setFast(false); else game.setAuto(false); };
    const plain = e => !e.ctrlKey && !e.metaKey && !e.altKey, reading = (e = {}) => game.stage.prompt && !game.paused && !document.querySelector('.screen, dialog[open]') && plain(e);
    // The touch screen's gestures (phone.js), each doing what its key or wheel does: a swipe down is P, a swipe up the wheel turned up. A
    // finger held still is Ctrl held in the story, fast-forward until it lifts, and Escape where that goes back: out of a screen, the pause
    // menu or the earlier lines (but not on the lines, where it may be selecting them). Two fingers held are Ctrl held too. A list moves
    // with the finger as its wheel turns it (screens.js, drag).
    let fingers = false; const stage = $('stage'), stop = () => { if (fingers) { fingers = false; game.setFast(false); } };
    const escape = () => (document.querySelector('dialog[open]') ?? document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    // Back on an Android phone, which the app (android/) passes on as this event: Escape, as the keyboard's. Before the game is up the event is
    // left untaken, and the app steps aside as Back does.
    document.addEventListener('appback', e => { e.preventDefault(); escape(); });
    // The Android app gone from the screen (another app, the phone locked): the pause menu comes up, which stills the story, and the music and
    // the menus' sounds are silent until it is back, as an app's are. Over the earlier lines, where no pause menu comes, the story's sounds are
    // stilled here too. An album film that is up keeps the music silent itself (screens.js).
    let stilled = [];
    if (inApp && /Android/.test(navigator.userAgent)) document.addEventListener('visibilitychange', () => {
      if (document.hidden) { const log = document.querySelector('dialog[open]'); if (!game.paused && !log) game.pauseMenu(); stilled = log && !game.paused ? ['steady', 'scene'] : ['steady']; for (const part of stilled) game.sound.hold(true, part); return; }
      for (const part of stilled) game.sound.hold(false, part); stilled = []; // a film still playing holds the music by itself
    });
    gestures(stage, {
      unit: () => stage.clientWidth / 640,
      drag: target => { const s = [game.overlay, game.screens].find(s => s.root.contains(target)), list = s && !s.covered && s.handlers?.at(-1)?.drag; return list?.within(target) ? list : null; },
      swipe: way => { if (way === 'down' && !game.paused) { game.pauseMenu(); return true; } if (way === 'up' && reading()) { game.screens.history(); return true; } return false; },
      hold: target => {
        if (!document.querySelector('dialog[open]') && !game.paused && !game.screens.back) { if (game.screens.root.firstChild) return false; fingers = true; game.setFast(true); return stop; } // the story
        if (target.closest('.history .lines')) return false;
        escape(); return true;
      },
      menu: target => target.closest('.history .lines'),
      two: on => { if (!on) stop(); else if (!game.paused && !document.querySelector('dialog[open]')) { fingers = true; game.setFast(true); } },
    });
    stage.addEventListener('touchend', () => { if (keepFull && !document.fullscreenElement && document.fullscreenEnabled) fullScreen(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); game.memory.flush(); } }); addEventListener('pagehide', () => game.memory.flush()); // what has been read
    $('stage').addEventListener('wheel', e => { if (e.deltaY < -20 && reading(e)) game.screens.history(); }, { passive: true });
    addEventListener('keydown', e => {
      if ((e.key === 'p' || e.key === 'P') && plain(e) && !e.repeat) { if (game.paused) game.overlay.leave?.(); else game.pauseMenu(); return; }
      if (game.paused) return;
      if (e.key === 'Escape' && plain(e) && !e.repeat && !game.screens.back) { e.preventDefault(); game.pauseMenu(); return; } // a screen that Escape closes keeps it
      if (reading(e) && (e.key === 'PageUp' || e.key === 'ArrowUp')) { e.preventDefault(); game.screens.history(); return; }
      if (reading(e) && (e.key === 'h' || e.key === 'H') && !e.repeat) { game.hideText(); return; }
      if (e.key === 'Control' && !e.repeat && !document.querySelector('dialog[open]')) { fromKeys.add('Control'); game.setFast(true); } else if (fromKeys.size && e.key !== 'Control') { fromKeys.clear(); game.setFast(false); }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === document.body) { e.preventDefault(); $('next').click(); }
    });
    addEventListener('keyup', e => { if (e.key === 'Control' && fromKeys.delete('Control')) game.setFast(false); }); addEventListener('blur', () => { if (fromKeys.delete('Control')) game.setFast(false); stop(); });
    game.start(game.fresh('START'));
  };
  if (inApp) begin.click(); // the apps open on the game itself
} catch (e) { document.documentElement.classList.remove('in-app'); begin.hidden = $('tongue').hidden = true; $('intro-note').textContent = `The game files could not be read: ${e.message}. Start the page with web/serve.mjs, and see README.md in the repository root if files are missing.`; }
