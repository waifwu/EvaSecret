// Menus the script asks the console for. The original art is painted on a canvas; what can be picked are real, invisible
// <button>s on top of it, and the one with the focus is the one the art shows as selected.
import { Reel, Art, SCALE, decoded, shade } from './art.js';
import { StoryLayer } from './story-text.js';
import { TICK } from './stage.js';
import { after } from './clock.js';
import { OPENS, FILL, plateOf } from './console.js';
import { cutContent } from './cut.js';
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const place = (e, x, y, w, h) => { for (const [k, v] of Object.entries({ x, y, w, h })) e.style.setProperty(`--${k}`, v); e.classList.add('at'); return e; };
// The outline of a bar in the art, in percent of its button: that much of the art lights up when the bar is selected.
export const shape = (b, points) => { b.style.setProperty('--shape', `polygon(${points})`); return b; };
export const frames = n => n * TICK;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', PageUp: 'before', PageDown: 'after' };
// Every question the game asks here starts on "No", except the two about system data.
const ASK = {
  title: { ja: 'タイトルへ戻りますか？', en: 'Go back to the title screen?', es: '¿Volver a la pantalla de título?', x: 208, start: 1 },
  system: { ja: 'システムデータをセーブしますか？', en: 'Save the system data?', es: '¿Guardar los datos del sistema?', x: 160, start: 0 },
  warn: { ja: 'システムデータをセーブしないと\nエクストラデータ等が反映されません。\n　　　セーブしますか？', en: 'Without saving the system data,\nwhat you unlocked in Extra is lost.\nSave it?', es: 'Si no se guardan los datos del sistema,\nse pierde lo desbloqueado en Extra.\n¿Guardarlos?', x: 140, start: 0 },
  save: { ja: 'セーブしますか？', en: 'Save here?', es: '¿Guardar aquí?' }, over: { ja: 'セーブデータを上書きしますか？', en: 'Replace this save?', es: '¿Sobrescribir esta partida?' },
  load: { ja: 'セーブデータをロードしますか？', en: 'Load this save?', es: '¿Cargar esta partida?' },
  // The player's own: before a line read already (game.js), and before a scene picked on the flowchart.
  skip: { ja: '既読の文章です。\n未読の文章までスキップしますか？', en: 'You have read this part before.\nSkip ahead to new text?', es: 'Esta parte ya se leyó.\n¿Saltar hasta el texto nuevo?' },
  replay: { ja: 'このシーンをもう一度読みますか？', en: 'Read this scene again?', es: '¿Volver a leer esta escena?' },
};
// The flowchart's own words, in the panel beside it. For a scene: its kind, by the colour of its hexagon as on the story map, and whether
// it has been played; for a chapter at either end of a page, which way it lies; for a chapter of the whole story, how far it has been played.
const FLOW_WORDS = {
  en: { kinds: ['Main story', 'Side story', 'Side story', 'Side story', 'Side story', 'No progress'], seen: 'Played: select it to read again.', unseen: 'Not played yet.', from: 'Comes from', to: 'Goes on to', go: 'Select it to turn to that chapter.', hidden: '???', cleared: 'Cleared', open: 'Played, not cleared yet', fresh: 'Not played yet', count: (a, b) => `Scenes played: ${a} of ${b}`, page: 'Select it to open its page.', whole: 'whole story' },
  es: { kinds: ['Historia principal', 'Historia secundaria', 'Historia secundaria', 'Historia secundaria', 'Historia secundaria', 'Sin avances'], seen: 'Jugada: selecciónala para releerla.', unseen: 'Todavía no se ha jugado.', from: 'Viene de', to: 'Sigue en', go: 'Selecciónalo para pasar a ese capítulo.', hidden: '???', cleared: 'Completado', open: 'Jugado, aún sin completar', fresh: 'Todavía no se ha jugado', count: (a, b) => `Escenas jugadas: ${a} de ${b}`, page: 'Selecciónalo para abrir su página.' },
  ja: { kinds: ['メインストーリー', 'サブストーリー', 'サブストーリー', 'サブストーリー', 'サブストーリー', '進展なし'], seen: '既読：選ぶともう一度読めます。', unseen: 'まだ見ていないシーンです。', from: '前の章', to: '次の章', go: '選ぶとその章に移ります。', hidden: '？？？', cleared: 'クリア済み', open: 'プレイ中（未クリア）', fresh: 'まだプレイしていません', count: (a, b) => `既読シーン：${a}／${b}`, page: '選ぶとその章のページを開きます。' },
};
// The flowchart's background is a honeycomb: its cell (c, r), where c + r is even, has its middle here, and a hexagon of the story map
// drawn FIT times its size stands inside one with the cell's rim around it. The chart keeps to the cells on the left; the panel is at PANEL.
const cell = (c, r) => [2.5 + 35 * c, 17.5 + 20 * r], FIT = 0.82, PANEL = 488;
// The whole story on that honeycomb, a cell a chapter: the three routes run down two columns each, a chapter half a row below the one
// before; the second and third leave the first sideways along a line of the comb, and where a chapter leads to several endings, they stand
// around the empty cell under it (HUB). The story's shape is fixed, so its cells are written out.
const WHOLE = {
  1: [5, 3], 2: [6, 4], 3: [6, 6], 4: [5, 7], 5: [6, 8], 6: [5, 9], 7: [6, 10], 8: [5, 11], 9: [6, 12], 10: [5, 13], 11: [6, 14], 12: [5, 15], 13: [3, 15], 14: [3, 17], 15: [4, 18], 16: [5, 17],
  17: [8, 6], 18: [9, 7], 19: [8, 8], 20: [9, 9], 21: [8, 10], 22: [9, 11], 23: [8, 12], 24: [9, 13], 25: [8, 14], 26: [7, 17], 27: [9, 17],
  28: [3, 3], 29: [2, 4], 30: [3, 5], 31: [2, 6], 32: [3, 7], 33: [2, 8], 34: [3, 9], 35: [2, 10], 36: [3, 11],
}, HUB = { 12: [4, 16], 25: [8, 16] };
// Pictures the game has no counterpart of, drawn for this player in each language by tools/english_art.py (flow, cut, ask): the Extra menu's
// Flowchart button, plain and lit, and the flowchart's title; the same for Cut Content; and the third answer to the question before
// skipping, plain and lit.
// Each is [file, x, y] with the offsets of a sprite's frame.
const OWN = { FLOW: [['FLOW_00.png', -104, -28], ['FLOW_01.png', -104, -28], ['FLOW_02.png', 0, 0]], CUT: [['CUT_00.png', -104, -28], ['CUT_01.png', -104, -28], ['CUT_02.png', 0, 0]], ASK: [['ASK_00.png', -96, -14], ['ASK_01.png', -96, -14]] };
const ownArt = new Map();
// Options, as the program lists them: name, its steps (loudness in percent, or 60ths of a second per letter), and the art of each step.
const LOUD = ['silent', 'quiet', 'normal', 'loud'];
const ROWS = [
  { kind: 'voice', label: 'Voices', steps: [0, 80, 90, 100], y: 86, names: LOUD }, { kind: 'music', label: 'Music', steps: [0, 70, 80, 90], y: 147, names: LOUD }, { kind: 'effects', label: 'Sound effects', steps: [0, 80, 90, 100], y: 208, names: LOUD },
  { kind: 'speed', label: 'Text speed', steps: [4, 2, 0], y: 269, art: [4, 2, 5], names: ['slow', 'normal', 'fast'] },
];
// The plates of the pause menu, in the order tools/english_art.py draws them: number 0 is the title, then every plate has a plain picture and a lit one.
const PLATES = ['RESUME', 'START AUTO', 'STOP AUTO', 'FAST FORWARD', 'SKIP SCENE', 'TEXT LOG', 'HIDE TEXT', 'SAVE', 'LOAD', 'OPTION', 'JAPANESE TEXT', 'ENGLISH TEXT', 'FULL SCREEN', 'WINDOW', 'BACK TO TITLE', 'PAUSE', 'AUTO', 'SPANISH TEXT', 'START', 'LOADING', 'OPENING MOVIE', 'BACK TO FLOWCHART', 'HIDE SKIP PROMPT', 'SHOW SKIP PROMPT', 'BACK TO CUT CONTENT'];
export const PAUSE = { f: [[132, 56], ...PLATES.flatMap(() => [[144, 32], [144, 32]])].map(([w, h], i) => [`PAUSE_${String(i).padStart(2, '0')}.png`, w, h, 0, 0]) };
export const plate = (name, lit) => 1 + 2 * PLATES.indexOf(name) + lit;

// Lays out the pieces of a picture in rows, each at its own size where it fits, on sheets of the screen above a line of words:
// [piece, x, y, width, height].
function sheets(pieces, W = 628, H = 408, GAP = 6) {
  const out = [[]]; let x = 0, y = 0, high = 0;
  for (const f of pieces) {
    if (!f.w || !f.h) continue; const k = Math.min(1, W / f.w, H / f.h), w = f.w * k, h = f.h * k; if (x && x + w > W) { x = 0; y += high + GAP; high = 0; } if (y && y + h > H) { out.push([]); x = y = high = 0; }
    out.at(-1).push([f, x, y, w, h]); x += w + GAP; high = Math.max(high, h);
  }
  for (const sheet of out) { const right = Math.max(...sheet.map(([, x, , w]) => x + w)), low = Math.max(...sheet.map(([, , y, , h]) => y + h)); for (const p of sheet) { p[1] += 320 - right / 2; p[2] += 212 - low / 2; } }
  return out;
}

// The script's own screens use one of these. The pause menu has a second one, which lies `over` the first and runs while the story's time stands still.
export class Screens {
  constructor(root, game, places, over = false) { Object.assign(this, { root, game, places, over }); }
  get covered() { return !!document.querySelector('dialog[open]') || (!this.over && this.game.paused); } // by the history or the pause menu
  get back() { return this.root.firstChild && this.handlers.at(-1).back; } // what Escape does here
  get console() { return this.game.stage.console; }
  get calm() { return this.game.stage.calm; }

  // Shows `node` until `run` calls its first argument with the answer. `move` and `back` handle the arrow keys and Escape;
  // without `move` the arrows step through the buttons. `fade` is how long the screen takes to appear and to go, in ms. With `fast`,
  // fast-forward ends it without an answer.
  ask(node, run, options = {}) {
    // Nothing new opens under the pause menu. The words of what waited are painted again once it is on the page, where their font is known.
    if (!this.over && this.game.paused) return this.game.gate.then(() => { const answer = this.ask(node, run, options); for (const x of this.root.querySelectorAll('.inked')) x.paint(); return answer; });
    const { move, back, fade = [0, 0], fast = false } = options; if (!this.over && !node.matches('.choices')) this.game.hush(); // a choice is part of the story
    let answer; const screen = el('div', { className: 'screen' }); screen.append(node); this.root.replaceChildren(screen); this.handlers = [{ move, back }];
    const keys = e => {
      if (this.covered || screen.inert || node.inert || e.ctrlKey || e.metaKey || e.altKey) return; const dir = KEYS[e.key], top = this.handlers.at(-1);
      if (e.key === 'Escape' && top.back) { e.preventDefault(); if (!e.repeat) top.back(); return; } if (!dir) return; e.preventDefault(); if (top.move) { top.move(dir); return; }
      const b = [...screen.querySelectorAll('button:not(:disabled)')].filter(x => !x.closest('[inert]')), step = dir === 'down' || dir === 'right' || dir === 'after' ? 1 : -1, at = b.indexOf(document.activeElement); b[at < 0 ? (step > 0 ? 0 : b.length - 1) : (at + step + b.length) % b.length]?.focus();
    };
    this.settle(screen); screen.onmousedown = e => { if (!e.target.closest('button')) e.preventDefault(); }; // a click on empty space keeps the current item selected
    return this.game.wait(done => {
      let over = false, stop; addEventListener('keydown', keys); if (fade[0] && !this.calm) screen.animate([{ opacity: 0 }, { opacity: 1 }], fade[0]);
      run((v, out = fade[1]) => {
        if (over) return; over = true; answer = v; screen.inert = true; if (!out || this.calm) return done();
        screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: out, fill: 'forwards' }); if (this.over) setTimeout(done, out); else stop = after(out, done);
      });
      return () => { stop?.(); removeEventListener('keydown', keys); screen.remove(); };
    }, { fast }).then(() => answer);
  }
  // Browsers send no focus event while their window is in the background, so the art is told by hand which item is selected.
  settle(node) { setTimeout(() => { const f = document.activeElement; if (!document.hasFocus() && node.contains(f)) f.onfocus?.(); }); }
  // A canvas in game pixels, painted again for every frame while it is on the page. It holds SCALE pixels to a game pixel (art.js). One
  // still waiting under the pause menu when the title or another game follows never gets there, and stops then.
  board(paint, w = 640, h = 448) {
    const c = place(el('canvas', { width: w * SCALE, height: h * SCALE, ariaHidden: 'true' }), 0, 0, w, h), x = c.getContext('2d'); x.scale(SCALE, SCALE); let last = performance.now(), seen = false; const { era } = this.game;
    const loop = now => { if (c.isConnected) seen = true; else if (seen || era !== this.game.era) return; const ticks = clamp((now - last) / TICK, 0, 30); last = now; x.clearRect(0, 0, w, h); paint(x, this.calm ? 0 : ticks); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return c;
  }
  // One picture of a sprite. If its animation never ends, as with changing backgrounds and the glow of a selected item, it is painted again for every frame while `on` says so, each time from the start.
  art(sprite, n, on = () => true) {
    const f = sprite.frames[n]; if (!sprite.anims?.[n]?.some(([op]) => op === 2)) { const img = Object.assign(f.img.cloneNode(), { alt: '' }); img.relabel = () => { img.src = sprite.frames[n].img.src; }; return img; }
    let reel = null; return this.board((x, t) => { if (!on()) { reel = null; return; } reel ??= new Reel(sprite, n); reel.advance(t); reel.draw(x, -f.x, -f.y); }, f.w, f.h);
  }
  zone(x, y, w, h, label, pick, aim) {
    const b = place(el('button', { type: 'button', className: aim ? 'zone' : 'zone bare' }), x, y, w, h); b.setAttribute('aria-label', label); b.lang = 'en'; b.onclick = pick;
    b.onpointermove = () => { if (document.activeElement !== b && !b.disabled) b.focus({ preventScroll: true }); }; if (aim) b.onfocus = aim; return b;
  }
  // A line of game text: `y` is where the letters stand, as in the program. What is seen is painted by ink().
  words(text, x, y, size, line, color, className = '') { const p = el('p', { className: `words ${className}`, textContent: text }); for (const [k, v] of Object.entries({ x, y, size, line })) p.style.setProperty(`--${k}`, v); p.style.color = color; return p; }
  // Paints the words() in `host` as the story's lines are painted (story-text.js): at the game's resolution, so they are scaled up with
  // the pictures rather than drawn sharper than everything around them. It goes over the rest of `host`, and paints again whenever the
  // words change; the paragraphs stay, unseen, for screen readers. A question box over `host` paints its own.
  ink(host) {
    const c = place(el('canvas', { width: 640 * SCALE, height: 448 * SCALE, ariaHidden: 'true' }), 0, 0, 640, 448), x = c.getContext('2d'); let due = false; x.scale(SCALE, SCALE);
    const paint = () => {
      due = false; x.clearRect(0, 0, 640, 448); x.textBaseline = 'middle'; x.lineJoin = 'round';
      for (const p of host.querySelectorAll('.words')) {
        if (!p.textContent || p.closest('[hidden]') || p.closest('.inked') !== host) continue;
        const v = k => parseFloat(p.style.getPropertyValue(`--${k}`)), size = v('size'), line = v('line'), middle = p.matches('.middle'); // .words in style.css
        x.save(); x.font = `500 ${size * (p.matches(':lang(en), :lang(es)') ? 0.9 : 1)}px ${getComputedStyle(p).fontFamily}`; x.fillStyle = p.style.color; x.globalAlpha = Number(p.style.opacity || 1);
        x.textAlign = middle || p.matches('.mid') ? 'center' : 'left'; x.shadowColor = '#000'; x.shadowBlur = 1.5 * SCALE; x.shadowOffsetY = 0.5 * SCALE; x.lineWidth = 1.3; x.strokeStyle = 'rgba(0,0,0,.75)';
        p.textContent.split('\n').forEach((row, i) => { const px = middle ? 320 : v('x'), py = Math.round(v('y') - size / 2 + line * i); x.strokeText(row, px, py); x.fillText(row, px, py); });
        x.restore();
      }
    };
    new MutationObserver(() => { if (!due) { due = true; requestAnimationFrame(paint); } }).observe(host, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'lang', 'hidden'] });
    host.paint = paint; host.classList.add('inked'); host.append(c); return host;
  }
  // After a change of language: the pictures, the choices and the player's own words on the screen now open.
  relabel() { for (const x of this.root.querySelectorAll('img, .choices, .relabel')) x.relabel?.(); }
  click(n) { this.game.sound.click(n); }
  load(...names) { return this.game.current(Promise.all(names.map(n => this.game.art.load(n)))); }
  // One of OWN's sprites, in the language shown, as Art gives the game's own: Spanish where it has one, else English.
  own(name) {
    let job = ownArt.get(name);
    if (!job) {
      const get = (file, x, y, tongue) => decoded(file, `${tongue}/`).then(img => ({ img, w: img.naturalWidth / SCALE, h: img.naturalHeight / SCALE, x, y }), () => null);
      job = Promise.all(['en', 'es', 'ja'].map(async t => [t, await Promise.all(OWN[name].map(([file, x, y]) => get(file, x, y, t)))])).then(list => {
        const by = Object.fromEntries(list.filter(([, frames]) => frames.every(Boolean))), { game } = this; if (!by.en) throw new Error(`The pictures ${name}_* are missing`);
        return { name, get frames() { return by[game.tongue] ?? by.en; } };
      });
      ownArt.set(name, job); job.catch(() => ownArt.delete(name));
    }
    return this.game.current(job);
  }
  image(sprite, n, x, y) { const f = sprite.frames[n]; return place(this.art(sprite, n), x + f.x, y + f.y, f.w, f.h); }
  button(sprite, normal, selected, x, y, label, pick, sound = 2) {
    const f = sprite.frames[normal], b = this.zone(x + f.x, y + f.y, f.w, f.h, label, () => { this.click(sound); pick(); }, () => { if (this.lit && this.lit !== b) this.click(1); this.lit?.classList.remove('lit'); this.lit = b; b.classList.add('lit'); }); b.className = 'art at';
    const look = (n, name, on) => { const a = this.art(sprite, n, on); a.className = name; return a; }; b.append(look(normal, 'normal'), look(selected, 'selected', () => this.lit === b)); return b;
  }

  async title(start = 0) {
    if (this.game.chartAt !== undefined || this.game.cutBack) return 3; // Extra, on the way back to the flowchart or Cut Content from a scene (game.js)
    const [bg, menu] = await this.load(...OPENS[142]), node = el('div'), sea = place(el('video', { src: 'assets/movie/RTT2.mp4', muted: true, loop: true, playsInline: true, ariaHidden: 'true' }), 0, 0, 640, 448);
    node.append(sea, this.image(bg, 0, 0, 0)); if (!this.calm) sea.play().catch(() => {}); this.lit = null;
    return this.ask(node, done => {
      const items = [[0, 1, 'New game', 0, 5, 50], [3, 4, 'Continue', 1, 2, 50], [6, 7, 'Options', 2, 2, 20], [9, 10, 'Extra', 3, 2, 20]];
      items.forEach(([on, off, label, value, sound, out], i) => { const b = this.button(menu, off, on, 320, 288 + 28 * i, label, () => done(value, frames(out)), sound); node.append(b); });
      node.querySelectorAll('button')[Math.max(0, start)].focus();
      // Left alone, the original plays its demo movie.
      let timer; const idle = () => { clearTimeout(timer); timer = setTimeout(() => (this.covered ? idle() : node.isConnected && done(-1, frames(50))), 75000); }; idle(); node.onpointermove = node.onkeydown = idle;
    }, { fade: [frames(100), 0] });
  }

  // The menu after "New game", and the same menu with other items for Extra. Extra has two more, the flowchart and Cut Content, which this
  // player answers itself: the script only ever hears of the game's own items. `at` is the item selected first. Extra's four stand two by
  // two over Back, and the arrows move among them that way; up from Back returns to the column it was reached from.
  async mode(extra, at = 0) {
    if (extra && this.game.chartAt !== undefined) return this.toFlowchart(); if (extra && this.game.cutBack) return this.toCut();
    const [bg, art] = await this.load(...OPENS[182]), [flow, cut] = extra ? await Promise.all([this.own('FLOW'), this.own('CUT')]) : [], node = el('div'); node.append(this.image(bg, 0, 0, 0), this.image(art, 12, 320, 240), this.image(art, extra ? 10 : 11, 112, 20)); this.lit = null; let back, column = at % 2;
    const move = dir => {
      const b = node.querySelectorAll('button'), i = [...b].indexOf(document.activeElement); if (i < 0) { b[0].focus(); return; } if (i < 4) column = i % 2;
      const to = { up: i === 4 ? 2 + column : i > 1 ? i - 2 : i, down: i < 2 ? i + 2 : 4, left: i < 4 ? i - column : i, right: i < 4 ? i - column + 1 : i }[dir]; if (to !== undefined) b[to].focus();
    };
    const answer = await this.ask(node, done => {
      const items = extra ? [[art, 4, 'Scenario chart', 0, 212, 168], [art, 6, 'Picture album', 1, 428, 168], [flow, 0, 'Flowchart', 3, 212, 256], [cut, 0, 'Cut content', 4, 428, 256]] : [[art, 0, 'Tutorial', 0, 320, 152], [art, 2, 'Main game', 1, 320, 224]]; back = () => { this.click(3); done(2); };
      node.append(...items.map(([sprite, f, label, value, x, y]) => this.button(sprite, f, f + 1, x, y, label, () => done(value))), this.button(art, 8, 9, 320, extra ? 344 : 336, 'Back', () => done(2))); node.querySelectorAll('button')[at].focus();
    }, { back: () => back(), move: extra && move, fade: [frames(10), frames(10)] });
    return answer === 3 ? this.toFlowchart() : answer === 4 ? this.toCut() : answer;
  }
  // The flowchart, then the Extra menu again on its button; or a scene to read again (game.js), which puts the script waiting here aside.
  async toFlowchart() { const card = await this.flowchart(); if (!card) return this.mode(true, 2); this.game.replay(card); return new Promise(() => {}); }
  // The same for Cut Content (cut.js) and a scene of it.
  async toCut() { const scene = await cutContent(this); if (!scene) return this.mode(true, 3); this.game.replayCut(scene); return new Promise(() => {}); }

  // The pause menu. The game has none: this is its SYSTEM MENU with more plates, each 16 to the right of the last one and 27 below it, as there.
  // They stand in two ladders: the first seven, for the story, and the rest. For fingers and small windows the plates are larger, and the second ladder starts beside the title.
  // `items` are { name, off, ask }; answers { at, item }.
  async pause(items, at) {
    const [art] = await this.load('PAUSE'), node = el('div', { role: 'dialog', ariaModal: 'true', ariaLabel: 'Pause menu' }), big = matchMedia('(pointer: coarse)').matches || this.root.clientWidth < 560; this.lit = null;
    const side = i => (i < 7 ? 0 : 1), step = i => i - 7 * side(i), spot = i => (big ? [44 + 12 * step(i) + 262 * side(i), 78 + 52 * (step(i) - side(i))] : [92 + 16 * step(i) + 216 * side(i), 112 + 27 * step(i)]);
    return this.ask(node, done => {
      const buttons = items.map((item, i) => {
        const { name, off, ask } = item, pick = async () => { if (!ask || !(await this.box(ask, node))) done({ at: i, item }); }, [x, y] = spot(i);
        const b = this.button(art, plate(name, 0), plate(name, 1), x, y, name[0] + name.slice(1).toLowerCase(), pick, i ? 2 : 3); b.disabled = !!off; return big ? place(b, x, y, 230, 51) : b;
      });
      node.append(this.image(art, 0, big ? 24 : 40, big ? 18 : 28), ...buttons); (buttons[at].disabled ? buttons[0] : buttons[at]).focus({ preventScroll: true });
      // Up and down go through both ladders, left and right across to the nearest step of the other one.
      this.handlers[0].move = dir => {
        const live = buttons.filter(b => !b.disabled), from = buttons.indexOf(document.activeElement), i = live.indexOf(document.activeElement); if (i < 0) { live[0].focus(); return; }
        if (dir === 'left' || dir === 'right') { const far = b => Math.abs(step(buttons.indexOf(b)) - step(from)), over = live.filter(b => side(buttons.indexOf(b)) !== side(from)).sort((a, b) => far(a) - far(b)); over[0]?.focus(); return; }
        live[(i + (dir === 'up' || dir === 'before' ? -1 : 1) + live.length) % live.length].focus();
      };
      this.leave = () => { if (!buttons[0].inert) buttons[0].click(); }; this.handlers[0].back = this.leave; this.again = () => done({ at });
    }).then(answer => { this.leave = this.again = null; return answer; });
  }

  // A video watched from the pause menu or Cut Content, until it ends or the player has seen enough. The menu's music waits meanwhile, and
  // comes back too when the title or a save takes the place of a film under the pause menu (halt() in game.js, which calls `release`).
  film(src, label) {
    const { game } = this, { sound } = game, v = place(el('video', { src, playsInline: true, volume: sound.level.music ** 2 }), 0, 0, 640, 448), node = el('div', { className: 'film' }, v); sound.hold(true, 'steady');
    let up = true; const outer = game.release, close = () => { if (!up) return; up = false; game.release = outer; v.onended = v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); sound.hold(false, 'steady'); }; game.release = () => { close(); outer?.(); };
    return this.ask(node, done => {
      const shut = () => done(), fail = e => { if (e.name !== 'AbortError') { console.warn(`The video ${src} could not be played`); shut(); } }, cover = this.zone(0, 0, 640, 448, `${label}. Close`, shut, () => {});
      this.handlers[0].back = shut; this.handlers[0].move = () => {}; v.onended = shut; v.onerror = fail; node.append(cover); cover.focus({ preventScroll: true }); v.play().catch(fail);
    }).finally(close);
  }

  // The chapter result. Its art is on the stage, under the story map.
  result() {
    const node = el('div'), part = this.console.result; return this.ask(node, done => {
      [['Continue', 267], ['Save', 347]].forEach(([label, y], i) => node.append(this.zone(425, y - 36, 128, 72, label, () => { this.click(2); done(i); }, () => { if (part.at !== i) this.click(1); part.select(i); }))); node.children[part.at].focus();
    }, { move: dir => node.children[dir === 'down' ? 1 : dir === 'up' ? 0 : part.at].focus() });
  }

  // Story choices: [{ text }], answered with the index. As in the original nothing is selected until you move.
  async choice(items, style) {
    const [art] = await this.load(...OPENS[0x1188]), base = { 0: 0, 3: 3, 6: 6 }[style] ?? 6, width = { 0: 264, 3: 144, 6: 381.6 }[base], row = 25.92, top = 224 - items.length * row / 2, node = el('div', { className: 'choices', role: 'group', ariaLabel: 'Choices', tabIndex: -1 });
    node.append(this.image(art, base, 320, top - 22), ...items.map((_, i) => this.image(art, base + 1, 320, top + row * i)), this.image(art, base + 2, 320, top + row * items.length));
    return this.ask(node, done => {
      items.forEach((item, i) => {
        const b = place(el('button', { type: 'button', className: 'choice', textContent: item.text }), 320 - width / 2, top + row * i, width, row);
        b.onpointermove = () => { if (document.activeElement !== b) b.focus({ preventScroll: true }); }; b.onfocus = () => { if (!b.classList.contains('lit')) this.click(1); node.querySelector('.lit')?.classList.remove('lit'); b.classList.add('lit'); layer.layout(); }; b.onclick = () => { this.click(2); done(i); }; node.append(b);
      });
      const layer = new StoryLayer(node); layer.layout(); node.focus({ preventScroll: true }); node.relabel = () => { node.querySelectorAll('.choice').forEach((b, i) => { b.textContent = items[i].text; }); layer.layout(); };
    });
  }

  // A question box. Answers 0 for yes and 1 for no, and the one before skipping also 2 for not asking again, on a row of its own
  // under those two; should its pictures not load, the question does without it.
  // Each question has as many lines in every language, so a change of language changes only its words.
  async box(kind, host) {
    const [art] = await this.load(...OPENS[202]), more = kind === 'skip' && await this.own('ASK').catch(() => null), q = ASK[kind], lines = q.en.split('\n').length, own = q.x !== undefined, rows = own ? lines === 1 ? 2 : 4 : lines + (more ? 3 : 2), node = el('div', { className: 'over relabel', role: 'group', ariaLabel: q.en });
    const top = own ? (lines === 1 ? 144 : 134) : Math.round((448 - rows * 26 - 92) * 0.45), end = top + 46 + 26 * rows, low = end - (own ? 16 : 13), y = low - (more ? 32 : 0), reels = [3, 4, 5, 6].map(i => new Reel(art, i)), side = [];
    const text = own ? this.words('', q.x, lines === 1 ? 209 : 204, 20, 24, '#ffeecf') : this.words('', 108, top + 68, 19.2, 24.96, '#ffeecf', 'tight');
    node.relabel = () => { const { tongue } = this.game; text.textContent = q[tongue]; if (own) text.classList.toggle('middle', tongue !== 'ja'); };
    node.append(this.board((x, t) => {
      const [head, middle, foot] = art.frames; x.drawImage(head.img, 77, top, head.w, head.h); for (let i = 0; i < rows; i++) x.drawImage(middle.img, 77, top + 46 + 26 * i, middle.w, middle.h); x.drawImage(foot.img, 77, end, foot.w, foot.h);
      for (const [i, px] of [[side.at_ === 0 ? 1 : 0, 260], [side.at_ === 1 ? 3 : 2, 380]]) { reels[i].advance(t); reels[i].draw(x, px, y); }
      if (more) { const f = more.frames[side.at_ === 2 ? 1 : 0]; x.drawImage(f.img, 320 + f.x, low + f.y, f.w, f.h); }
    }), text); this.ink(node);
    const build = done => {
      const pick = i => { this.click(i ? 3 : 2); done(i); }, aim = i => { if (side.at_ !== undefined && side.at_ !== i) this.click(1); side.at_ = i; };
      side.push(this.zone(224, y - 14, 72, 29, 'Yes', () => pick(0), () => aim(0)), this.zone(344, y - 14, 72, 29, 'No', () => pick(1), () => aim(1))); if (more) side.push(this.zone(224, low - 14, 192, 29, "Don't show again", () => pick(2), () => aim(2))); node.append(...side); node.relabel(); // only now: the box may have waited under the pause menu, where the language can change
    };
    let across = q.start ?? 1; // yes or no, whichever was selected last: up from the row under them goes back to it
    const handlers = { move: dir => { if (side.at_ < 2) across = side.at_; side[dir === 'left' ? 0 : dir === 'right' ? 1 : !more ? side.at_ : dir === 'down' || dir === 'after' ? 2 : across].focus(); }, back: kind === 'system' || kind === 'warn' ? undefined : () => side[1].click(), fast: kind === 'skip' };
    if (!host) return this.ask(node, done => { build(done); queueMicrotask(() => side[q.start ?? 1].focus()); }, handlers);
    const before = document.activeElement; return new Promise(done => {
      build(v => { node.remove(); this.handlers.pop(); for (const k of host.children) k.inert = false; before?.focus(); done(v); }); for (const k of host.children) k.inert = true; host.append(node); this.handlers.push(handlers); side[1].focus(); this.settle(node);
    });
  }

  // The card map: pick where to go next. Answers { card, left } or { result } for the system menu. The picture is on the stage.
  async cards() {
    const part = this.console.cards, { list } = part, node = el('div'), n = list.length; if (!n) return { card: -1 };
    let menu = null; const [menuArt] = await this.load('CS_MENU');
    return this.ask(node, done => {
      const name = p => this.places[p.file.match(/plc(\w+)\.spd/i)[1].toUpperCase()] ?? 'Unknown place';
      const pick = async () => { const answer = part.pick(); node.inert = true; await this.console.rest(part); done(answer); };
      const buttons = list.map((p, i) => this.zone(370, 162, 208, 40, name(p), () => (part.at === i ? pick() : turn(i)), () => { if (part.at !== i) turn(i); })); for (const b of buttons) { b.onpointermove = null; b.classList.add('plate'); }
      const turn = i => {
        if (i < 0 || i >= n) return; if (i !== part.at) { this.click(6); part.turn(i); }
        buttons.forEach((b, k) => { const d = k - i; b.style.setProperty('--y', 162 + 51 * d); b.hidden = Math.abs(d) > 3; b.setAttribute('aria-current', !d); }); if (document.activeElement !== buttons[i]) buttons[i].focus({ preventScroll: true });
      };
      const system = shape(this.zone(278, 400, 160, 32, 'System menu', () => toggle(!menu)), '1.6% 9.4%, 88% 9.4%, 92.4% 30%, 92.4% 90%, 9.5% 90%'), toggle = open => {
        this.click(open ? 12 : 3); part.toggle(open); show(open);
      };
      const show = open => {
        menu?.remove(); menu = null; system.setAttribute('aria-expanded', open); for (const b of buttons) b.inert = open; if (!open) { buttons[part.at].focus({ preventScroll: true }); return; } this.lit = null;
        menu = el('div', { className: 'menu' }); [[2, 265, 303, 'Save', 3], [3, 281, 330, 'Load', 4], [1, 297, 357, 'Options', 2], [0, 313, 384, 'Back to title', 1]].forEach(([f, x, y, label, result], i) => menu.append(this.button(menuArt, f, f + 4, x, y, label, () => { part.item = i; done({ result }); })));
        node.append(menu); menu.children[part.item ?? 0].focus(); if (!this.calm) menu.animate([{ opacity: 0 }, { opacity: 1 }], frames(8));
      };
      node.append(...buttons, system); turn(part.at); if (part.menuOpen) show(true); // coming back from saving or options, the menu is still open
      node.onwheel = e => { if (!menu && Math.abs(e.deltaY) > 20 && !(node.busy > performance.now())) { node.busy = performance.now() + 180; turn(part.at + Math.sign(e.deltaY)); } };
      node.onclick = e => { if (menu && !menu.contains(e.target) && !system.contains(e.target)) toggle(false); };
      this.handlers[0].move = dir => { const by = { up: -1, down: 1 }[dir]; if (!by) return; if (!menu) return turn(part.at + by); const b = [...menu.children], to = b.indexOf(document.activeElement) + by; b[to]?.focus(); };
      this.handlers[0].back = () => toggle(!menu);
      this.handlers[0].drag = { axis: 'y', step: 51, within: t => !menu && buttons.includes(t.closest('button')), go: by => { const to = part.at + by; if (to < 0 || to >= n) return false; turn(to); return true; } }; // a finger, as the wheel
    }).then(answer => { if (answer?.card) part.item = 0; return answer; });
  }

  // Extra: the scenario chart. Its art is on the stage, under the story map of the chapter that was picked.
  chart() {
    const { console: { chartScreen: part }, game } = this, node = el('div'), { length } = this.console.chart; return this.ask(node, done => {
      const zones = []; let busy = false; const go = i => { if (i && i !== part.at) { part.at = i; this.click(1); } zones[part.at].focus({ preventScroll: true }); };
      const pick = async () => { if (busy) return; busy = true; this.click(2); const chapter = await part.choose(); done({ chapter }); };
      for (let i = 1; i < length; i++) { const n = part.node(i); if (!n.chapter) continue; const number = game.vars.table2('CHAPTER_DATA')[n.chapter * 10 + 8]; const f = part.marks[i][0].sprite.frames[part.marks[i][0].frame]; zones[i] = this.zone(n.x + f.x, n.y + f.y, f.w, f.h, `Chapter ${number || n.chapter}${part.open_(i) ? '' : ', not finished yet'}`, () => { part.at = i; pick(); }, () => { if (part.at !== i) { part.at = i; this.click(1); } zones.forEach((z, k) => { z.tabIndex = k === i ? 0 : -1; }); }); node.append(zones[i]); }
      const leave = () => { this.click(3); done({ chapter: 0 }); }; node.append(shape(this.zone(48, 399, 148, 26, 'Back', leave), '0 0, 100% 0, 93% 100%, 0 100%')); // the CANCEL bar in the art
      this.handlers[0].move = dir => go(part.node(part.at)[dir]); this.handlers[0].back = leave; go(part.at);
    }, {});
  }

  // Extra: every event picture seen so far, twelve to a page. Cut Content (cut.js) shows its pictures the same way, as a `set` of { list,
  // title, name() }: all of them open, each fitted to its place whatever its size, and the pieces of one made of several are laid out
  // together, on as many sheets as they need.
  async album(set = null) {
    const { game } = this, list = set?.list ?? game.album.list, [bg, tags, bits, grid] = await this.load('AL_00', 'AL_02', 'AL_01', 'AL_03'), node = el('div'), pages = Math.ceil(list.length / 12), seen = i => !!set || game.album.seen.has(list[i][0]);
    const fit = (x, f, px, py, w, h, most) => { const k = Math.min(most, w / f.w, h / f.h); x.drawImage(f.img, px - f.w * k / 2, py - f.h * k / 2, f.w * k, f.h * k); }, main = s => s.frames.reduce((a, f) => (f.w * f.h > a.w * a.h ? f : a));
    const text = el('div'), caption = this.words('', 0, 446, 16, 20, '#ffeecf', 'middle'); let told = null; if (set) { text.append(caption); this.ink(text); }
    let page = 0, at = 0, small = [], open = null, pressed = null, pulse = 0; const back = new Reel(bg, 0), put = (x, s, f, px, py) => { const g = s.frames[f]; x.drawImage(g.img, px + g.x, py + g.y, g.w, g.h); }, spot = k => [128 + 128 * (k % 4), 133 + 100 * Math.floor(k / 4)], count = () => Math.min(12, list.length - page * 12);
    const fetch_ = async () => { const p = page, pics = await Promise.all(Array.from({ length: count() }, (_, k) => (seen(p * 12 + k) ? game.art.load(list[p * 12 + k][1]).catch(() => null) : null))); if (p === page) small = pics; };
    const digits = (x, n, tens, ones) => { if (n > 9) put(x, tags, 10 + Math.floor(n / 10), tens, 58); put(x, tags, 10 + n % 10, ones, 58); };
    await fetch_();
    return this.ask(node, done => {
      const zones = Array.from({ length: 12 }, (_, k) => { const [x, y] = spot(k); return this.zone(x - 56, y - 44, 112, 88, '', () => view(k), () => { if (at !== k) { at = k; this.click(1); } stop(); }); });
      // One tab stop for the whole grid; the arrow keys move inside it.
      const stop = () => zones.forEach((z, k) => { z.tabIndex = k === at ? 0 : -1; }), table = el('div', { role: 'grid', ariaLabel: 'Pictures' }, ...[0, 4, 8].map(r => el('div', { role: 'row' }, ...zones.slice(r, r + 4).map(z => el('div', { role: 'gridcell' }, z)))));
      const name = () => zones.forEach((z, k) => { const i = page * 12 + k; z.hidden = i >= list.length; z.setAttribute('aria-label', i < list.length ? set ? list[i][0] : `Picture ${i + 1}${seen(i) ? '' : ', not seen yet'}` : ''); z.parentNode.hidden = z.hidden; });
      const focus = () => { stop(); zones[at].focus({ preventScroll: true }); };
      const press = (b, sound, then) => { if (pressed) return; pressed = b; this.click(sound); setTimeout(() => { pressed = null; then(); }, frames(8)); };
      const turn = by => { if (page + by < 0 || page + by >= pages) return; press(by < 0 ? 'before' : 'after', 14, async () => { page += by; while (at >= count()) at -= 4; small = []; name(); sides(); focus(); await fetch_(); }); };
      const leave = () => press('leave', 3, () => done(0)), before = shape(this.zone(163, 396, 96, 32, 'Previous page', () => turn(-1)), '3.5% 35%, 11% 10%, 97.5% 10%, 97.5% 96%, 11% 96%, 3.5% 75%'), after = shape(this.zone(381, 396, 96, 32, 'Next page', () => turn(1)), '2.5% 10%, 89% 10%, 96.5% 35%, 96.5% 75%, 89% 96%, 2.5% 96%'), quit = shape(this.zone(264, 396, 112, 32, 'Back', leave), '3% 10%, 97% 10%, 97% 96%, 3% 96%'), sides = () => { before.disabled = page === 0; after.disabled = page === pages - 1; };
      const view = async k => {
        at = k; const i = page * 12 + k; if (!seen(i)) { this.click(4); return; } if (open) return; this.click(11); open = { alpha: 0, by: 0.05 }; const sprite = await game.art.load(list[i][2]).catch(e => { console.warn(e.message); return null; });
        if (!node.isConnected) return; if (!sprite) { open = null; this.click(4); return; } open.reel = new Reel(sprite, 0); open.sheets = set && sheets(sprite.frames); open.piece = 0; // the album may have been left meanwhile; a picture that did not load can be asked for again
        const shut = () => { if (!open || open.by < 0) return; this.click(3); open.by = -0.05; }, pieces = open.sheets?.length ?? 1, step = by => { if (!open || open.by < 0 || open.piece + by < 0 || open.piece + by >= pieces) return false; this.click(1); open.piece += by; return true; };
        const cover = this.zone(0, 0, 640, 448, set ? list[i][0] : `Picture ${i + 1}. Close`, () => { if (!step(1)) shut(); }, () => {}); for (const z of node.children) z.inert = true; node.append(cover); cover.focus(); this.handlers.push({ move: dir => step(dir === 'left' || dir === 'up' || dir === 'before' ? -1 : 1), back: shut, drag: { axis: 'x', step: 60, once: true, within: () => pieces > 1, go: step } }); open.end = () => { cover.remove(); for (const z of node.children) z.inert = false; this.handlers.pop(); open = null; focus(); };
      };
      const move = dir => {
        if (dir === 'before' || dir === 'after') return turn(dir === 'before' ? -1 : 1); const n = count(), row = at - at % 4; let to = at; if (dir === 'left') to = row + (at + 3) % 4; if (dir === 'right') to = row + (at + 1) % 4; if (dir === 'up') to = (at + 8) % 12; if (dir === 'down') to = (at + 4) % 12;
        if (to >= n) to = dir === 'left' ? n - 1 : dir === 'right' ? row : dir === 'up' ? to - 4 * Math.ceil((to - n + 1) / 4) : to % 4; if (to !== at) { this.click(1); at = to; } focus();
      };
      node.append(this.board((x, t) => {
        back.advance(t); back.draw(x, 0, 0); put(x, grid, 0, 320, 233); if (set) { const f = set.title.frames[2], k = Math.min(1, 300 / f.w); x.drawImage(f.img, 24, 8, f.w * k, f.h * k); } else put(x, tags, 0, 32, 8); put(x, tags, pressed === 'before' ? 3 : page ? 1 : 2, 163, 396); put(x, tags, pressed === 'after' ? 6 : page < pages - 1 ? 4 : 5, 381, 396); put(x, tags, pressed === 'leave' ? 8 : 7, 264, 396); put(x, tags, 9, 482, 40); digits(x, page + 1, 542, 558); digits(x, pages, 586, 602);
        pulse = (pulse + t * 0.05) % 2;
        for (let k = 0; k < count(); k++) {
          const [px, py] = spot(k), s = small[k], have = seen(page * 12 + k); x.save(); if (k !== at) x.filter = 'brightness(.75)'; if (s) { if (set) fit(x, main(s), px, py, 100, 72, 1); else put(x, s, 0, px, py); } else if (!have) put(x, bits, 0, px, py); x.restore();
          if (k === at) { x.save(); x.filter = `brightness(${1 + (pulse < 1 ? pulse : 2 - pulse) * 0.6})`; put(x, bits, 2, px, py); x.restore(); }
        }
        if (open?.reel) { open.alpha = clamp(open.alpha + open.by * (this.calm ? 20 : t), 0, 1); if (set) { x.globalAlpha = open.alpha; x.fillStyle = '#000'; x.fillRect(0, 0, 640, 448); for (const [f, px, py, w, h] of open.sheets[open.piece]) x.drawImage(f.img, px, py, w, h); x.globalAlpha = 1; } else { open.reel.advance(t); open.reel.draw(x, 0, 0, { alpha: open.alpha }); } if (open.by < 0 && !open.alpha) open.end(); }
        if (set) { const i = page * 12 + at, n = open?.sheets?.length, now = `${set.name()}  ${list[i][0]}${n > 1 ? `  ${open.piece + 1}/${n}` : ''}`; if (told !== now) caption.textContent = told = now; }
      }), ...(set ? [text] : []), table, before, quit, after); name(); sides(); focus(); this.handlers[0].move = move; this.handlers[0].back = leave;
      this.handlers[0].drag = { axis: 'x', step: 60, once: true, within: t => !open && node.contains(t), go: by => { turn(by); return true; } }; // a page a swipe, as Page Up and Page Down
    }, { fade: [frames(10), frames(20)] });
  }

  // Extra: the flowchart (flow.js), in the cells of the background's honeycomb. It opens on the whole story, a hexagon a chapter, the
  // routes running down side by side (WHOLE). A chapter picked opens its page, where the story runs down too: a stage a row, its main
  // scene in the column on the left and the other scenes on offer then beside it, side stories before those that move nothing, in the
  // colours of the story map once played. The chapter it comes from stands on top and those it goes on to at the bottom; a mark beside a
  // scene says it asks a choice, and the answers given show in the panel on the right. A scene played can be read again: answers its
  // card, or 0 to go back. It opens on the page of the scene read last, else on the whole story at the chapter looked at last.
  async flowchart() {
    const { game } = this, reread = game.chartAt; game.chartAt = undefined; // the scene read again just now, if any: read once, so that a failure here cannot keep bringing the player back
    const { story, vars, memory } = game, list = story.chapters, [bg, hex, tags, slct, bar] = await this.load('CHT_BG', 'CS_HEX', 'AL_02', 'W_SLCT', 'CS_00'), flow = await this.own('FLOW');
    const C = vars.table2('CHAPTER_DATA'), T = vars.table2('CHAPTER_SUB_TITLE'), info = c => story.cards.get(c), seen = c => game.seen(c), cards = ch => ch.stages.flat(), started = ch => cards(ch).some(seen), cleared = ch => !!vars.get('@com_flag', ch.done) || ch.stages.findLast(s => s.length).some(c => !info(c).kind && seen(c)); // by the game's own mark, else by its last main scene
    const words = () => FLOW_WORDS[game.tongue] ?? FLOW_WORDS.en, english = ch => game.translations.en?.titles?.[ch.chapter] || `Chapter ${C[ch.chapter * 10 + 8]}`, placeOf = c => plateOf(vars, c);
    const got = new Map(), want = file => { if (file && !got.has(file)) { got.set(file, null); game.art.load(file).then(s => got.set(file, s), () => {}); } return got.get(file); }; // pictures fetched when first needed
    const back = new Reel(bg, 0); let page = -1, at = 0, nodes = [], edges = [], hubs = [], pressed = null, busy = false, pulse = 0, shown = null; // page -1 is the whole story
    // The whole story: a node a chapter, and the lines from each to the chapters it leads to, through the hub under it if it has one.
    const whole = () => {
      const out = [], lines = [], joins = [], where = c => out.find(n => n.chapter.chapter === c);
      for (const ch of list) { const p = WHOLE[ch.chapter]; if (p) { const [x, y] = cell(...p); out.push({ chapter: ch, x, y, lit: started(ch), done: cleared(ch) }); } }
      for (const n of out) {
        const to = n.chapter.next.map(where).filter(Boolean), hub = HUB[n.chapter.chapter], from = [n.x, n.y];
        if (hub) { const h = cell(...hub), lit = to.some(t => t.lit); joins.push([...h, lit]); lines.push([from, h, lit, 3]); for (const t of to) lines.push([h, [t.x, t.y], t.lit, 3]); }
        else for (const t of to) lines.push([from, [t.x, t.y], t.lit, 3]);
      }
      return [out, lines, joins];
    };
    // A chapter's page: a stage a row, its main scene in column 2 and up to three others in every other cell after it, along a line of the
    // comb; more go in the cells half a row lower between them. The rows stand as near the middle of the screen as the comb allows, and
    // several chapters next stand around the empty cell under the last stage.
    const lay = ch => {
      const kind = c => info(c).kind, stages = ch.stages.filter(s => s.length), to = ch.next.map(c => story.chapterOf(c)).filter(Boolean).slice(0, 4), from = ch.from.map(c => story.chapterOf(c)).find(Boolean);
      const span = (from ? 2 : 0) + 2 * (stages.length - 1) + [1, 2, 3, 4, 4][to.length]; let row = Math.max(2, Math.min(2 * Math.round((10.3 - span / 2) / 2), (20 - span) & ~1));
      const out = [], lines = [], joins = []; let prev = null;
      if (from) { const [x, y] = cell(2, row); out.push({ chapter: from, way: 'from', x, y, lit: started(from), done: cleared(from) }); prev = [x, y]; row += 2; }
      for (const s of stages) {
        const mains = s.filter(c => !kind(c)), rest = [...mains.slice(1), ...s.filter(c => kind(c) > 0 && kind(c) < 5), ...s.filter(c => kind(c) === 5)], head = mains[0] ?? rest.shift(), here = cell(2, row);
        out.push({ card: head, x: here[0], y: here[1] }); if (prev) lines.push([prev, here, seen(head), 4]); prev = here;
        let last = here; rest.forEach((card, i) => { const p = i < 3 ? cell(4 + 2 * i, row) : cell(2 * i - 1, row + 1); out.push({ card, x: p[0], y: p[1] }); lines.push([i < 3 ? last : cell(2 * i - 2, row), p, seen(card), 2.5]); if (i < 3) last = p; });
        row += 2;
      }
      row -= 2; // the last stage's
      if (to.length === 1) { const p = cell(2, row + 2); out.push({ chapter: to[0], way: 'to', x: p[0], y: p[1], lit: started(to[0]), done: cleared(to[0]) }); lines.push([prev, p, started(to[0]), 4]); }
      else if (to.length) {
        const hub = cell(2, row + 2), ring = [[], [], [[1, 3], [3, 3]], [[1, 3], [2, 4], [3, 3]], [[1, 1], [1, 3], [2, 4], [3, 3]]][to.length], lit = to.some(started);
        joins.push([...hub, lit]); lines.push([prev, hub, lit, 4]); to.forEach((t, i) => { const p = cell(ring[i][0], row + ring[i][1]); out.push({ chapter: t, way: 'to', x: p[0], y: p[1], lit: started(t), done: cleared(t) }); lines.push([hub, p, started(t), 4]); });
      }
      return [out, lines, joins];
    };
    const node = el('div', { role: 'group' }), group = el('div'), panel = el('div', { className: 'relabel' }), options = el('div'), line = color => this.words('', PANEL, 0, 17, 22, color, 'mid');
    const kindLine = line('#aee7ff'), stateLine = line('#ffeecf'), hintLine = line('#eba794'); panel.append(kindLine, stateLine, hintLine, options); this.ink(panel);
    return this.ask(node, done => {
      const press = (b, sound, then) => { if (pressed || busy) return; pressed = b; this.click(sound); setTimeout(() => { pressed = null; then(); }, frames(8)); };
      const leave = () => press('leave', 3, () => { const here = list[page]; if (here) open(-1, n => n.chapter === here); else done(0); }); // a page goes back to the whole story, which goes back to Extra
      const turn = by => { const p = page + by; if (page < 0 || p < 0 || p >= list.length) return; press(by < 0 ? 'before' : 'after', 14, () => open(p, n => !!n.card)); };
      const before = shape(this.zone(PANEL - 98, 362, 96, 32, 'Previous chapter', () => turn(-1)), '3.5% 35%, 11% 10%, 97.5% 10%, 97.5% 96%, 11% 96%, 3.5% 75%'), after = shape(this.zone(PANEL + 2, 362, 96, 32, 'Next chapter', () => turn(1)), '2.5% 10%, 89% 10%, 96.5% 35%, 96.5% 75%, 89% 96%, 2.5% 96%');
      const quit = shape(this.zone(PANEL - 56, 400, 112, 32, 'Back', leave), '3% 10%, 97% 10%, 97% 96%, 3% 96%');
      // What the selected node says, in the language shown.
      const describe = () => {
        const n = nodes[at], w = words(), say = (p, y, text) => { p.style.setProperty('--y', y); p.textContent = text; }; options.replaceChildren(); shown = n; for (const p of [kindLine, stateLine, hintLine]) p.textContent = ''; if (!n) return;
        if (page < 0) { const all = cards(n.chapter), a = all.filter(seen).length; say(kindLine, 178, n.done ? w.cleared : a ? w.open : w.fresh); say(stateLine, 201, w.count(a, all.length)); say(hintLine, 232, w.page); return; }
        if (n.chapter) { say(kindLine, 176, n.way === 'from' ? w.from : w.to); say(stateLine, 198, w.go); return; } // above its title, which is taller in Japanese
        const c = info(n.card), on = seen(n.card); say(kindLine, 222, w.kinds[c.kind] ?? ''); say(stateLine, 245, on ? w.seen : w.unseen);
        let row = 0; for (const q of c.choices) { const picked = memory.picked(q.at); q.options.forEach((o, i) => { const p = this.words(on ? game.option(o.raw) : w.hidden, PANEL - 132, 299 + 26 * row++, 17, 26, picked.includes(i) ? '#ffeecf' : '#eba794'); if (on && !picked.includes(i)) p.style.opacity = 0.55; options.append(p); }); }
      };
      panel.relabel = describe;
      const aim = (i, quiet) => { if (i !== at && !quiet) this.click(1); at = i; group.querySelectorAll('button').forEach((b, k) => { b.tabIndex = k === at ? 0 : -1; }); describe(); };
      const focus = () => { group.children[at]?.focus({ preventScroll: true }); aim(at); };
      // A tap may not focus what it taps, so the panel is first made to show it; and nothing else is picked while the question is asked.
      const pick = async i => {
        if (busy || pressed) return; aim(i, true); const n = nodes[i];
        if (page < 0) { this.click(2); open(list.indexOf(n.chapter), k => !!k.card); return; }
        if (n.chapter) { this.click(2); const here = list[page], way = n.way === 'from' ? 'to' : 'from'; open(list.indexOf(n.chapter), k => k.chapter === here && k.way === way); return; } // the way back is selected there
        if (!seen(n.card)) { this.click(4); return; } this.click(2); busy = true; const no = await this.box('replay', node).catch(e => { console.warn(e.message); return 1; }); busy = false; if (no) { focus(); return; } done(n.card);
      };
      // The whole story (-1) or a chapter's page, with the node `to` picks selected, else the first.
      const open = (p, to) => {
        page = p; const ch = list[p]; if (ch) game.flowPage = ch.chapter; [nodes, edges, hubs] = ch ? lay(ch) : whole();
        for (const n of nodes) want(n.card ? placeOf(n.card) : T[n.chapter.chapter * 4 + 3]); if (ch) want(T[ch.chapter * 4 + 3]);
        at = Math.max(0, to ? nodes.findIndex(to) : 0);
        group.replaceChildren(...nodes.map((n, i) => {
          let label;
          if (n.card) { const c = info(n.card), plc = placeOf(n.card).match(/plc(\w+)\.spd/i)?.[1]?.toUpperCase(); label = `${this.places[plc] ?? 'Unknown place'}, ${FLOW_WORDS.en.kinds[c.kind].toLowerCase()}${seen(n.card) ? '' : ', not played yet'}${c.choices.length ? ', with a choice' : ''}`; }
          else if (n.way) label = `${n.way === 'from' ? 'Comes from' : 'Goes on to'} ${english(n.chapter)}`;
          else { const all = cards(n.chapter), a = all.filter(seen).length; label = `${english(n.chapter)}, ${n.done ? 'cleared' : a ? `${a} of ${all.length} scenes played` : 'not played yet'}`; }
          return this.zone(n.x - 17, n.y - 17, 34, 34, label, () => pick(i), () => aim(i));
        }));
        node.setAttribute('aria-label', `Flowchart: ${ch ? english(ch) : FLOW_WORDS.en.whole}`); before.hidden = after.hidden = !ch; before.disabled = p <= 0; after.disabled = !ch || p === list.length - 1; focus();
      };
      // The arrows go to the nearest node that way, counting distance across twice as much as along. On the whole story, whose routes
      // zigzag, up and down follow the story instead, down to the chapter next on the same route and up to the one before, and left and
      // right go to the next route.
      const move = dir => {
        if (dir === 'before' || dir === 'after') return turn(dir === 'before' ? -1 : 1); const [ax, ay] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir], from = nodes[at];
        if (!group.contains(document.activeElement) || !from) { const b = [before, quit, after].filter(z => !z.disabled && !z.hidden), i = b.indexOf(document.activeElement); if (dir === 'up' || i < 0) focus(); else if (ax) b[clamp(i + ax, 0, b.length - 1)].focus(); return; }
        if (page < 0 && ay) { const ch = from.chapter, to = ay < 0 ? ch.from[0] : [...ch.next].sort((a, b) => (story.chapterOf(a).route !== ch.route) - (story.chapterOf(b).route !== ch.route))[0], i = nodes.findIndex(n => n.chapter.chapter === to); if (i >= 0) { group.children[i].focus({ preventScroll: true }); return; } }
        let best = -1, score = Infinity;
        const least = page < 0 && ax ? 50 : 1; // sideways on the whole story, past the zigzag of a route to the next route
        nodes.forEach((n, i) => { const dx = n.x - from.x, dy = n.y - from.y, along = dx * ax + dy * ay, across = Math.abs(dx * ay) + Math.abs(dy * ax); if (along > least && along + 2 * across < score) { score = along + 2 * across; best = i; } });
        if (best >= 0) group.children[best].focus({ preventScroll: true }); else if (dir === 'down') quit.focus();
      };
      const put = (x, f, px, py, k = 1, tint = [1, 1, 1], alpha = 1) => { x.globalAlpha = alpha; x.drawImage(shade(f, tint), px + f.x * k, py + f.y * k, f.w * k, f.h * k); x.globalAlpha = 1; };
      const titled = (x, ch, y, k, lit = true) => { const s = want(T[ch.chapter * 4 + 3]), f = s?.frames[0]; if (f) put(x, f, 632 - (f.w + f.x) * k, y, k, lit ? [1, 1, 1] : [0.6, 0.6, 0.6]); }; // its words keep to the right of the picture
      const digits = (x, n, px, py, k, lit) => { const s = String(C[n.chapter * 10 + 8]); [...s].forEach((d, j) => put(x, bar.frames[2 + +d], px + (j - s.length / 2) * 24 * k, py - 20 * k, k, lit)); };
      node.append(this.board((x, t) => {
        back.advance(t); back.draw(x, 0, 0); const head = flow.frames[2], hk = Math.min(1, 300 / head.w); put(x, head, 632 - head.w * hk, 6, hk);
        pulse = (pulse + t * 0.05) % 2; const glow = this.calm ? 1.3 : 1 + (pulse < 1 ? pulse : 2 - pulse) * 0.6, focused = [before, quit, after].includes(document.activeElement) ? -1 : at, ch = list[page];
        // The lines first, along the comb, and where several part, the rim of the empty cell they part in.
        x.lineCap = x.lineJoin = 'round'; for (const [[x1, y1], [x2, y2], lit, w] of edges) { x.strokeStyle = lit ? '#ffb31a' : 'rgba(255, 179, 26, 0.22)'; x.lineWidth = lit ? w : w - 1; x.shadowColor = '#ff7a00'; x.shadowBlur = lit ? 6 * SCALE : 0; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); } x.shadowBlur = 0;
        for (const [hx, hy, lit] of hubs) put(x, hex.frames[2], hx, hy, FIT * 0.6, lit ? [1, 0.7, 0.2] : [0.45, 0.35, 0.25]);
        const one = (n, i) => {
          const sel = i === focused, k = FIT * (sel ? 1.12 : 1), g = sel ? glow : 1;
          if (n.chapter) { // a chapter, in the plain frame so its number shows (three times over, as that frame lets the comb through): in the colours of the main story once started, its outline gold once cleared
            const fill = (n.done ? [0.04, 0.5, 0.22] : n.lit ? [0.03, 0.3, 0.14] : [0.14, 0.14, 0.14]).map(v => v * g), rim = n.done ? [1, 1, 0] : n.lit ? [1, 0.75, 0.25] : [0.5, 0.45, 0.4];
            for (let j = 0; j < 3; j++) put(x, hex.frames[1], n.x, n.y, k, fill); put(x, hex.frames[2], n.x, n.y, k, rim.map(v => v * g)); digits(x, n.chapter, n.x, n.y, 0.4 * k, (n.lit ? [1, 1, 1] : [0.5, 0.5, 0.5]).map(v => v * g)); return;
          }
          const c = info(n.card), on = seen(n.card); put(x, hex.frames[0], n.x, n.y, k, (on ? FILL[c.kind] : FILL[-2]).map(v => v * g)); put(x, hex.frames[2], n.x, n.y, k, (c.kind === 0 ? [1, 1, 0] : [1, 1, 1]).map(v => v * g * (on ? 1 : 0.45)));
          if (c.choices.length) { const r = 17 * k; x.save(); x.translate(n.x + r, n.y - r * 0.55); x.rotate(Math.PI / 4); x.fillStyle = on ? '#eba794' : '#5b4c48'; x.strokeStyle = '#2a1208'; x.lineWidth = 1.5; x.fillRect(-4, -4, 8, 8); x.strokeRect(-4, -4, 8, 8); x.restore(); }
        };
        nodes.forEach((n, i) => { if (i !== focused) one(n, i); }); if (nodes[focused]) one(nodes[focused], focused);
        // The panel: the title of the chapter, and the place of the scene selected and the choice it asks, or the title of the chapter it leads to.
        const n = nodes[at]; if (ch) titled(x, ch, 58, 0.55); else if (n) titled(x, n.chapter, 58, 0.55, n.lit); // the deepest title, in Japanese, ends at 148
        if (ch && n?.card) {
          const f = want(placeOf(n.card)); if (f) put(x, f.frames[0], PANEL, 178, 1, seen(n.card) ? [1, 1, 1] : [0.45, 0.45, 0.45]);
          const rows = info(n.card).choices.reduce((a, q) => a + q.options.length, 0); if (rows) { put(x, slct.frames[0], PANEL, 256); for (let i = 0; i < rows; i++) put(x, slct.frames[1], PANEL, 278 + 26 * i); put(x, slct.frames[2], PANEL, 278 + 26 * rows); }
        } else if (ch && n?.chapter) titled(x, n.chapter, 210, 0.5, n.lit);
        const on = b => pressed === b || document.activeElement === { before, after, leave: quit }[b]; // pressed, or selected from the keyboard
        if (ch) { put(x, tags.frames[on('before') ? 3 : page ? 1 : 2], PANEL - 98, 362); put(x, tags.frames[on('after') ? 6 : page < list.length - 1 ? 4 : 5], PANEL + 2, 362); } put(x, tags.frames[on('leave') ? 8 : 7], PANEL - 56, 400);
        if (shown !== n) describe();
      }), group, panel, before, quit, after);
      this.handlers[0].move = move; this.handlers[0].back = leave;
      this.handlers[0].drag = { axis: 'x', step: 60, once: true, within: t => page >= 0 && node.contains(t) && !t.closest('.over'), go: by => { turn(by); return true; } }; // a chapter a swipe, as Page Up and Page Down
      const last = reread !== undefined ? info(reread)?.chapter : undefined;
      if (last !== undefined) open(list.findIndex(ch => ch.chapter === last), n => n.card === reread); else open(-1, n => n.chapter.chapter === game.flowPage);
    }, { fade: [frames(10), frames(20)] });
  }

  // The original options: four steps for each kind of sound, three speeds for the text.
  async settings() {
    const { game } = this, [bg, art] = await this.load('OPT_BG01', 'OPT01'), node = el('div', {}, ...await this.backdrop()), reel = {}, get = n => (reel[n] ??= new Reel(art, n)); let row = 0, col = game.step(ROWS[0]);
    return this.ask(node, done => {
      const zones = ROWS.map((r, i) => r.steps.map((_, k) => this.zone(277 + 70 * k, r.y, 70, 48, `${r.label}: ${r.names[k]}`, () => { this.click(2); game.choose_(r, k); name(); }, () => aim(i, k))));
      const leave = sound => { this.click(sound); done(0); }, exit = this.zone(479, 326, 86, 48, 'Exit', () => leave(2), () => aim(4, 0)); 
      const aim = (i, k) => { if (i !== row || k !== col) this.click(1); row = i; col = k; }, go = (i, k) => (i === 4 ? exit : zones[i][k]).focus({ preventScroll: true });
      const name = () => zones.flat().forEach(z => z.setAttribute('aria-pressed', 'false')) ?? ROWS.forEach((r, i) => zones[i][game.step(r)].setAttribute('aria-pressed', 'true'));
      node.append(this.board((x, t) => {
        const used = new Set(), draw = (n, px, py) => { const r = get(n); if (!used.has(n)) { used.add(n); r.advance(t); } r.draw(x, px, py); }; new Reel(bg, 0).draw(x, 320, 224);
        ROWS.forEach((r, i) => { const on = i === row, set = game.step(r); draw(on ? i + 4 : i, 73, 113 + 61 * i); r.steps.forEach((_, k) => { const a = r.art?.[k] ?? k; draw((on && k === col ? 26 : k === set ? 20 : on ? 14 : 8) + a, 284 + 70 * k, r.y); }); }); draw(row === 4 ? 33 : 32, 494, 326);
      }), ...zones.flat(), exit); name(); go(0, col);
      this.handlers[0].move = dir => { if (dir === 'up' || dir === 'down') { const to = (row + (dir === 'down' ? 1 : 4)) % 5; return go(to, to === 4 ? 0 : game.step(ROWS[to])); } if (row === 4) return; const n = ROWS[row].steps.length; go(row, (col + (dir === 'right' ? 1 : n - 1)) % n); }; this.handlers[0].back = () => leave(3);
    }, { fade: [frames(10), frames(10)] });
  }

  // The honeycomb behind the options and the saves. The script puts it on the stage itself; in the pause menu it comes with the screen.
  async backdrop() { if (!this.over) return []; const [comb] = await this.load('SL01'); return [this.image(comb, 0, 0, 0)]; }
  // The original save and load screen: one long row of slots that slides past. Loading also shows the saves the game made by itself.
  async row(saving, moment = this.game.point) {
    const { game } = this, [art, empty, full, chosen] = await this.load('SL02', 'SL_ICON1', 'SL_ICON2', 'SL_ICON3'), node = el('div', {}, ...await this.backdrop()); let rows = game.slots(saving), at = 0, cancel = false, shift = 0, goal = null; const n = rows.length, reels = {};
    const newest = rows.reduce((a, r, i) => (r.save && (a < 0 || r.save.date > rows[a].save.date) ? i : a), -1); at = Math.max(0, newest); const off = i => { const k = ((i - at) % n + n) % n; return k > n / 2 ? k - n : k; };
    return this.ask(node, done => {
      const subject = this.words('', 192, 374, 22, 24.2, '#aee7ff'), comment = this.words('', 48, 424, 22, 24.2, '#aee7ff'); // the date stands below both lines of a title
      const zones = rows.map((r, i) => this.zone(0, 130, 66, 176, '', () => (i === at && !goal ? pick() : slide(off(i))), () => { cancel = false; lay(); })); for (const z of zones) z.onpointermove = null;
      const leave = sound => { this.click(sound); done(0); }, quit = this.zone(488, 392, 128, 32, 'Cancel', () => leave(2), () => { if (!cancel) { cancel = true; this.click(1); lay(); } });
      const lay = () => {
        const s = rows[at].save, moving = goal || shift; zones.forEach((z, i) => { const k = off(i); z.style.setProperty('--x', 171 + 70 * k); z.hidden = k < -2 || k > 6; z.tabIndex = k ? -1 : 0; z.setAttribute('aria-label', `${rows[i].label}: ${rows[i].save ? `${rows[i].save.title}, ${new Date(rows[i].save.date).toLocaleString('en')}` : 'empty'}`); });
        subject.textContent = moving || cancel || !s ? '' : (s.subject ?? s.title); subject.lang = s?.tongue ?? this.root.lang; comment.textContent = moving || cancel || !s ? '' : `${stamp(s.date)}${rows[at].own ? `  ${rows[at].label}` : ''}`;
      };
      const stamp = d => { const t = new Date(d), p = v => String(v).padStart(2, ' '); return `${t.getFullYear()}/${p(t.getMonth() + 1)}/${p(t.getDate())} ${p(t.getHours())}:${String(t.getMinutes()).padStart(2, '0')}`; };
      const slide = by => { if (!by) return; if (goal) { if (Math.sign(by) === goal.dir && goal.left < 4) goal.left++; return; } cancel = false; goal = { left: Math.abs(by), dir: Math.sign(by) }; next(); }, next = () => { at = (at + goal.dir + n) % n; shift = 70 * goal.dir; this.click(1); lay(); if (this.calm) settle(); }, settle = () => { shift = 0; if (--goal.left > 0) next(); else { goal = null; lay(); zones[at].focus({ preventScroll: true }); } };
      const pick = async () => {
        const r = rows[at]; if (!saving && !r.save) { this.click(4); return; } this.click(2); if (await this.box(saving ? (r.save ? 'over' : 'save') : 'load', node)) return;
        if (!saving) { game.load(r.n); return; } const failed = game.store(r.n, moment); rows = game.slots(saving); lay(); if (failed) comment.textContent = failed;
      };
      let spare = 0; node.append(this.board((x, t) => {
        const put = (f, px, py) => { const g = art.frames[f]; x.drawImage(g.img, px + g.x, py + g.y, g.w, g.h); }; for (spare += t; spare >= 1 && goal; spare--) { shift -= Math.sign(shift) * 14; if (!shift) settle(); } spare %= 1;
        put(1, 0, 88); const still = !goal && !cancel; for (let i = 0; i < n; i++) { const k = off(i), px = 204 + 70 * k + shift; if (px < -80 || px > 720) continue; const has = rows[i].save ? 1 : 0; if (!k && still) { const r = (reels[`${i},${has}`] ??= new Reel(chosen, i + 30 * has)); r.advance(t); r.draw(x, px, 218); } else { const g = (has ? full : empty).frames[i]; x.drawImage(g.img, px + g.x, 218 + g.y, g.w, g.h); } }
        put(0, 0, 340); put(saving ? 2 : 3, 16, 16); put(still ? 7 : 6, 0, 88); put(cancel ? 5 : 4, 488, 392);
      }), ...zones, quit, subject, comment); this.ink(node); lay(); zones[at].focus({ preventScroll: true });
      node.onwheel = e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) > 12) slide(Math.sign(d)); };
      this.handlers[0].move = dir => { if (dir === 'left' || dir === 'right') { if (!cancel) slide(dir === 'left' ? -1 : 1); } else if (cancel) { this.click(1); zones[at].focus({ preventScroll: true }); } else if (!goal) quit.focus(); }; this.handlers[0].back = () => leave(3);
      this.handlers[0].drag = { axis: 'x', step: 70, within: t => zones.includes(t.closest('button')), go: by => { slide(by); return true; } }; // a finger, as the wheel; it goes round
    }, { fade: [frames(10), frames(10)] });
  }

  // ---- The lines of this scene so far, over the picture.
  // Keep a line of context when paging through the history.
  history() {
    const { log } = this.game.messages, lines = el('p', { className: 'lines', textContent: log.join('\n') || this.game.words.quiet }), page = el('div', {}, lines), d = el('dialog', { className: 'history', tabIndex: 0 }, page); d.setAttribute('aria-label', 'Earlier lines'); lines.lang = log.length ? this.game.tongue : 'en';
    const rows = 16, layer = new StoryLayer(page);
    const by = n => { lines.scrollTop += n * lines.clientHeight / rows; };
    d.onkeydown = e => {
      const n = { ArrowUp: -1, ArrowDown: 1, PageUp: 1 - rows, PageDown: rows - 1 }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); by(n); } else if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); d.close(); }
    };
    d.onclick = () => { if (getSelection().isCollapsed) d.close(); }; d.onclose = () => { d.remove(); this.game.resume(); document.getElementById('next').focus({ preventScroll: true, focusVisible: false }); };
    document.getElementById('stage').append(d); d.show(); d.focus({ preventScroll: true }); lines.scrollTop = lines.scrollHeight;
    layer.layout(); lines.onscroll = () => layer.draw(); return new Promise(done => d.addEventListener('close', done));
  }
}
