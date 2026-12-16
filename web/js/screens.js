// Menus the script asks the console for. The original art is painted on a canvas; what can be picked are real, invisible
// <button>s on top of it, and the one with the focus is the one the art shows as selected.
import { Reel } from './art.js';
import { TICK } from './stage.js';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const place = (e, x, y, w, h) => { for (const [k, v] of Object.entries({ x, y, w, h })) e.style.setProperty(`--${k}`, v); e.classList.add('at'); return e; };
const under = () => document.querySelector('dialog[open]'); // one of the page's own windows covers the game
const frames = n => n * TICK, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', PageUp: 'before', PageDown: 'after' };
// Every question the game asks here starts on "No", except the two about system data.
const ASK = {
  title: { text: 'タイトルへ戻りますか？', en: 'Go back to the title screen?', note: 'Go back to the title screen?', x: 208, start: 1 },
  system: { text: 'システムデータをセーブしますか？', en: 'Save the system data?', more: 'It holds the scenario chart and the picture album.', note: 'Save the system data? It holds the scenario chart and the picture album.', x: 160, start: 0 },
  warn: { text: 'システムデータをセーブしないと\nエクストラデータ等が反映されません。\n　　　セーブしますか？', en: 'Without saving the system data,\nwhat you unlocked in Extra is lost.\nSave it?', note: 'Without saving, what you unlocked in Extra will be lost. Save?', x: 140, start: 0 },
  save: { text: 'セーブしますか？', en: 'Save here?', note: 'Save here?' }, over: { text: 'セーブデータを上書きしますか？', en: 'Replace this save?', note: 'Replace this save?' }, load: { text: 'セーブデータをロードしますか？', en: 'Load this save?', note: 'Load this save?' },
};
// Options, as the program lists them: name, its steps (loudness in percent, or 60ths of a second per letter), and the art of each step.
const LOUD = ['silent', 'quiet', 'normal', 'loud'];
const ROWS = [
  { kind: 'voice', label: 'Voices', steps: [0, 80, 90, 100], y: 86, names: LOUD }, { kind: 'music', label: 'Music', steps: [0, 70, 80, 90], y: 147, names: LOUD }, { kind: 'effects', label: 'Sound effects', steps: [0, 80, 90, 100], y: 208, names: LOUD },
  { kind: 'speed', label: 'Text speed', steps: [4, 2, 0], y: 269, art: [4, 2, 5], names: ['slow', 'normal', 'fast'] },
];

export class Screens {
  constructor(root, game, places) { Object.assign(this, { root, game, places }); }
  get console() { return this.game.stage.console; }
  get calm() { return this.game.stage.calm; }

  // Shows `node` until `run` calls its first argument with the answer. `move` and `back` handle the arrow keys and Escape;
  // without `move` the arrows step through the buttons. `fade` is how long the screen takes to appear and to go, in ms.
  ask(node, run, { move, back, fade = [0, 0] } = {}) {
    let answer; const screen = el('div', { className: 'screen' }); screen.append(node); this.root.replaceChildren(screen); this.handlers = [{ move, back }];
    const keys = e => {
      if (under() || screen.inert || node.inert || e.ctrlKey || e.metaKey || e.altKey) return; const dir = KEYS[e.key], top = this.handlers.at(-1);
      if (e.key === 'Escape' && top.back) { e.preventDefault(); top.back(); return; } if (!dir) return; e.preventDefault(); if (top.move) { top.move(dir); return; }
      const b = [...screen.querySelectorAll('button:not(:disabled)')].filter(x => !x.closest('[inert]')), step = dir === 'down' || dir === 'right' || dir === 'after' ? 1 : -1, at = b.indexOf(document.activeElement); b[at < 0 ? (step > 0 ? 0 : b.length - 1) : (at + step + b.length) % b.length]?.focus();
    };
    this.settle(screen); screen.onmousedown = e => { if (!e.target.closest('button')) e.preventDefault(); }; // a click on empty space keeps the current item selected
    return this.game.wait(done => {
      let over = false, timer; addEventListener('keydown', keys); if (fade[0] && !this.calm) screen.animate([{ opacity: 0 }, { opacity: 1 }], fade[0]);
      run((v, out = fade[1]) => {
        if (over) return; over = true; answer = v; screen.inert = true; if (!out || this.calm) return done();
        screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: out, fill: 'forwards' }); timer = setTimeout(done, out);
      });
      return () => { clearTimeout(timer); removeEventListener('keydown', keys); screen.remove(); };
    }, { fast: false }).then(() => answer);
  }
  // Browsers send no focus event while their window is in the background, so the art is told by hand which item is selected.
  settle(node) { setTimeout(() => { const f = document.activeElement; if (!document.hasFocus() && node.contains(f)) f.onfocus?.(); }); }
  // A canvas in game pixels, painted again for every frame while it is on the page.
  board(paint, w = 640, h = 448) {
    const c = place(el('canvas', { width: w, height: h, ariaHidden: 'true' }), 0, 0, w, h), x = c.getContext('2d'); let last = performance.now(), seen = false;
    const loop = now => { if (c.isConnected) seen = true; else if (seen) return; const ticks = clamp((now - last) / TICK, 0, 30); last = now; x.clearRect(0, 0, w, h); paint(x, this.calm ? 0 : ticks); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return c;
  }
  // One picture of a sprite. If its animation never ends, as with changing backgrounds and the glow of a selected item, it is painted again for every frame while `on` says so, each time from the start.
  art(sprite, n, on = () => true) {
    const f = sprite.frames[n]; if (!sprite.anims?.[n]?.some(([op]) => op === 2)) return Object.assign(f.img.cloneNode(), { alt: '' });
    let reel = null; return this.board((x, t) => { if (!on()) { reel = null; return; } reel ??= new Reel(sprite, n); reel.advance(t); reel.draw(x, -f.x, -f.y); }, f.w, f.h);
  }
  zone(x, y, w, h, label, pick, aim) {
    const b = place(el('button', { type: 'button', className: aim ? 'zone' : 'zone bare' }), x, y, w, h); b.setAttribute('aria-label', label); b.lang = 'en'; b.onclick = pick;
    b.onpointermove = () => { if (document.activeElement !== b && !b.disabled) b.focus({ preventScroll: true }); }; if (aim) b.onfocus = aim; return b;
  }
  // A line of game text: `y` is where the letters stand, as in the program.
  words(text, x, y, size, line, color, className = '') { const p = el('p', { className: `words ${className}`, textContent: text }); for (const [k, v] of Object.entries({ x, y, size, line })) p.style.setProperty(`--${k}`, v); p.style.color = color; return p; }
  click(n) { this.game.sound.click(n); }
  load(...names) { return this.game.current(Promise.all(names.map(n => this.game.art.load(n)))); }
  image(sprite, n, x, y) { const f = sprite.frames[n]; return place(this.art(sprite, n), x + f.x, y + f.y, f.w, f.h); }
  button(sprite, normal, selected, x, y, label, pick, sound = 2) {
    const f = sprite.frames[normal], b = this.zone(x + f.x, y + f.y, f.w, f.h, label, () => { this.click(sound); pick(); }, () => { if (this.lit && this.lit !== b) this.click(1); this.lit?.classList.remove('lit'); this.lit = b; b.classList.add('lit'); }); b.className = 'art at';
    const look = (n, name, on) => { const a = this.art(sprite, n, on); a.className = name; return a; }; b.append(look(normal, 'normal'), look(selected, 'selected', () => this.lit === b)); return b;
  }

  async title(start = 0) {
    const [bg, menu] = await this.load('TITLE_BG', 'TL_MENU'), node = el('div'), sea = place(el('video', { src: 'assets/movie/RTT2.mp4', muted: true, loop: true, playsInline: true, ariaHidden: 'true' }), 0, 0, 640, 448);
    node.append(sea, this.image(bg, 0, 0, 0)); if (!this.calm) sea.play().catch(() => {}); this.lit = null;
    return this.ask(node, done => {
      const items = [[0, 1, 'New game', 0, 5, 50], [3, 4, 'Continue', 1, 2, 50], [6, 7, 'Options', 2, 2, 20], [9, 10, 'Extra', 3, 2, 20]];
      items.forEach(([on, off, label, value, sound, out], i) => { const b = this.button(menu, off, on, 320, 288 + 28 * i, label, () => done(value, frames(out)), sound); node.append(b); });
      node.querySelectorAll('button')[Math.max(0, start)].focus();
      // Left alone, the original plays its demo movie.
      let timer; const idle = () => { clearTimeout(timer); timer = setTimeout(() => (under() ? idle() : node.isConnected && done(-1, frames(50))), 75000); }; idle(); node.onpointermove = node.onkeydown = idle;
    }, { fade: [frames(100), 0] });
  }

  // The menu after "New game", and the same menu with other items for Extra.
  async mode(extra) {
    const [bg, art] = await this.load('MODE_BG01', 'MODE01'), node = el('div'); node.append(this.image(bg, 0, 0, 0), this.image(art, 12, 320, 240), this.image(art, extra ? 10 : 11, 112, 20)); this.lit = null; let back;
    return this.ask(node, done => {
      const [a, b] = extra ? [[4, 'Scenario chart'], [6, 'Picture album']] : [[0, 'Tutorial'], [2, 'Main game']]; back = () => { this.click(3); done(2); };
      node.append(this.button(art, a[0], a[0] + 1, 320, 152, a[1], () => done(0)), this.button(art, b[0], b[0] + 1, 320, 224, b[1], () => done(1)), this.button(art, 8, 9, 320, 336, 'Back', () => done(2))); node.querySelector('button').focus();
    }, { back: () => back(), fade: [frames(10), frames(10)] });
  }

  // The chapter result. Its art is on the stage, under the story map.
  result() {
    const node = el('div'), part = this.console.result; return this.ask(node, done => {
      [['Continue', 267], ['Save', 347]].forEach(([label, y], i) => node.append(this.zone(425, y - 36, 128, 72, label, () => { this.click(2); done(i); }, () => { if (part.at !== i) this.click(1); part.select(i); }))); node.children[part.at].focus();
    }, { move: dir => node.children[dir === 'down' ? 1 : dir === 'up' ? 0 : part.at].focus() });
  }

  // Story choices: [{ text }], answered with the index. As in the original nothing is selected until you move.
  async choice(items, style) {
    const [art] = await this.load('W_SLCT'), base = { 0: 0, 3: 3, 6: 6 }[style] ?? 6, width = { 0: 264, 3: 144, 6: 381.6 }[base], row = 25.92, top = 224 - items.length * row / 2, node = el('div', { role: 'group', ariaLabel: 'Choices', tabIndex: -1 });
    node.append(this.image(art, base, 320, top - 22), ...items.map((_, i) => this.image(art, base + 1, 320, top + row * i)), this.image(art, base + 2, 320, top + row * items.length));
    return this.ask(node, done => {
      items.forEach((item, i) => {
        const b = place(el('button', { type: 'button', className: 'choice', textContent: item.text }), 320 - width / 2, top + row * i, width, row);
        b.onpointermove = () => { if (document.activeElement !== b) b.focus({ preventScroll: true }); }; b.onfocus = () => { this.click(1); node.querySelector('.lit')?.classList.remove('lit'); b.classList.add('lit'); }; b.onclick = () => { this.click(2); done(i); }; node.append(b);
      }); node.focus({ preventScroll: true });
    });
  }

  // A question box. Answers 0 for yes and 1 for no. The small English line underneath is not from the game.
  async box(kind, host) {
    const [art] = await this.load('W_DIALG'), q = ASK[kind], { english } = this.game, text = english ? q.en : q.text, lines = text.split('\n').length, own = q.x !== undefined, rows = own ? lines === 1 ? 2 : 4 : lines + 2, node = el('div', { className: 'over', role: 'group', ariaLabel: q.note });
    const top = own ? (lines === 1 ? 144 : 134) : (448 - rows * 26 - 92) * 0.45, end = top + 46 + 26 * rows, y = end - (own ? 16 : 13), reels = [3, 4, 5, 6].map(i => new Reel(art, i)), side = [];
    node.append(this.board((x, t) => {
      x.drawImage(art.frames[0].img, 77, top); for (let i = 0; i < rows; i++) x.drawImage(art.frames[1].img, 77, top + 46 + 26 * i); x.drawImage(art.frames[2].img, 77, end);
      for (const [i, px] of [[side.at_ ? 0 : 1, 260], [side.at_ ? 3 : 2, 380]]) { reels[i].advance(t); reels[i].draw(x, px, y); }
    }), own ? this.words(text, q.x, lines === 1 ? 209 : 204, 20, 24, '#ffeecf', english ? 'middle' : '') : this.words(text, 108, top + 68, 19.2, 24.96, '#ffeecf', 'tight'), place(el('p', { className: 'note', lang: 'en', textContent: english ? q.more ?? '' : q.note }), 40, end + 50, 560, 40));
    const build = done => {
      const pick = i => { this.click(i ? 3 : 2); done(i); }, aim = i => { if (side.at_ !== undefined && side.at_ !== i) this.click(1); side.at_ = i; };
      side.push(this.zone(224, y - 14, 72, 29, 'Yes', () => pick(0), () => aim(0)), this.zone(344, y - 14, 72, 29, 'No', () => pick(1), () => aim(1))); node.append(...side);
    };
    const handlers = { move: dir => side[dir === 'left' ? 0 : dir === 'right' ? 1 : side.at_].focus(), back: kind === 'system' || kind === 'warn' ? undefined : () => side[1].click() };
    if (!host) return this.ask(node, done => { build(done); queueMicrotask(() => side[q.start ?? 1].focus()); }, handlers);
    const before = document.activeElement; return new Promise(done => {
      build(v => { node.remove(); this.handlers.pop(); for (const k of host.children) k.inert = false; before?.focus(); done(v); }); for (const k of host.children) k.inert = true; host.append(node); this.handlers.push(handlers); side[1].focus(); this.settle(node);
    });
  }

  // The card map: pick where to go next. Answers { card, left } or { result } for the system menu. The picture is on the stage.
  async cards() {
    const part = this.console.cards, { list } = part, node = el('div'), n = list.length; if (!n) return { card: -1 };
    let menu = null; const caption = place(el('p', { className: 'caption', lang: 'en' }), 330, 308, 288, 24), [menuArt] = await this.load('CS_MENU');
    return this.ask(node, done => {
      const name = p => this.places[p.file.match(/plc(\w+)\.spd/i)[1].toUpperCase()] ?? 'Unknown place';
      const pick = async () => { const answer = part.pick(); node.inert = true; await this.console.rest(part); done(answer); };
      const buttons = list.map((p, i) => this.zone(370, 162, 208, 40, name(p), () => (part.at === i ? pick() : turn(i)), () => { if (part.at !== i) turn(i); })); for (const b of buttons) { b.onpointermove = null; b.classList.add('plate'); }
      const turn = i => {
        if (i < 0 || i >= n) return; if (i !== part.at) { this.click(6); part.turn(i); }
        buttons.forEach((b, k) => { const d = k - i; b.style.setProperty('--y', 162 + 51 * d); b.hidden = Math.abs(d) > 3; b.setAttribute('aria-current', !d); }); caption.textContent = name(list[i]); if (document.activeElement !== buttons[i]) buttons[i].focus({ preventScroll: true });
      };
      const system = this.zone(278, 400, 160, 32, 'System menu', () => toggle(!menu)), toggle = open => {
        this.click(open ? 12 : 3); part.toggle(open); show(open);
      };
      const show = open => {
        menu?.remove(); menu = null; system.setAttribute('aria-expanded', open); for (const b of buttons) b.inert = open; if (!open) { buttons[part.at].focus({ preventScroll: true }); return; } this.lit = null;
        menu = el('div', { className: 'menu' }); [[2, 265, 303, 'Save', 3], [3, 281, 330, 'Load', 4], [1, 297, 357, 'Options', 2], [0, 313, 384, 'Back to title', 1]].forEach(([f, x, y, label, result], i) => menu.append(this.button(menuArt, f, f + 4, x, y, label, () => { part.item = i; done({ result }); })));
        node.append(menu); menu.children[part.item ?? 0].focus(); if (!this.calm) menu.animate([{ opacity: 0 }, { opacity: 1 }], frames(8));
      };
      node.append(...buttons, caption, system); turn(part.at); if (part.menuOpen) show(true); // coming back from saving or options, the menu is still open
      node.onwheel = e => { if (!menu && Math.abs(e.deltaY) > 20 && !(node.busy > performance.now())) { node.busy = performance.now() + 180; turn(part.at + Math.sign(e.deltaY)); } };
      node.onclick = e => { if (menu && !menu.contains(e.target) && !system.contains(e.target)) toggle(false); };
      this.handlers[0].move = dir => { const by = { up: -1, down: 1 }[dir]; if (!by) return; if (!menu) return turn(part.at + by); const b = [...menu.children], to = b.indexOf(document.activeElement) + by; b[to]?.focus(); };
      this.handlers[0].back = () => toggle(!menu);
    }).then(answer => { if (answer?.card) part.item = 0; return answer; });
  }

  // Extra: the scenario chart. Its art is on the stage, under the story map of the chapter that was picked.
  chart() {
    const { console: { chartScreen: part }, game } = this, node = el('div'), { length } = this.console.chart; return this.ask(node, done => {
      const zones = []; let busy = false; const go = i => { if (i && i !== part.at) { part.at = i; this.click(1); } zones[part.at].focus({ preventScroll: true }); };
      const pick = async () => { if (busy) return; busy = true; this.click(2); const chapter = await part.choose(); done({ chapter }); };
      for (let i = 1; i < length; i++) { const n = part.node(i); if (!n.chapter) continue; const number = game.vars.table2('CHAPTER_DATA')[n.chapter * 10 + 8]; const f = part.marks[i][0].sprite.frames[part.marks[i][0].frame]; zones[i] = this.zone(n.x + f.x, n.y + f.y, f.w, f.h, `Chapter ${number || n.chapter}${part.open_(i) ? '' : ', not finished yet'}`, () => { part.at = i; pick(); }, () => { if (part.at !== i) { part.at = i; this.click(1); } zones.forEach((z, k) => { z.tabIndex = k === i ? 0 : -1; }); }); node.append(zones[i]); }
      const leave = () => { this.click(3); done({ chapter: 0 }); }; node.append(this.zone(48, 399, 148, 26, 'Back', leave)); // the CANCEL bar in the art
      this.handlers[0].move = dir => go(part.node(part.at)[dir]); this.handlers[0].back = leave; go(part.at);
    }, {});
  }

  // Extra: every event picture seen so far, twelve to a page.
  async album() {
    const { game } = this, { list } = game.album, [bg, tags, bits, grid] = await this.load('AL_00', 'AL_02', 'AL_01', 'AL_03'), node = el('div'), pages = Math.ceil(list.length / 12), seen = i => game.album.seen.has(list[i][0]);
    let page = 0, at = 0, small = [], open = null, pressed = null, pulse = 0; const back = new Reel(bg, 0), put = (x, s, f, px, py) => { const g = s.frames[f]; x.drawImage(g.img, px + g.x, py + g.y); }, spot = k => [128 + 128 * (k % 4), 133 + 100 * Math.floor(k / 4)], count = () => Math.min(12, list.length - page * 12);
    const fetch_ = async () => { const p = page, pics = await Promise.all(Array.from({ length: count() }, (_, k) => (seen(p * 12 + k) ? game.art.load(list[p * 12 + k][1]) : null))); if (p === page) small = pics; };
    const digits = (x, n, tens, ones) => { if (n > 9) put(x, tags, 10 + Math.floor(n / 10), tens, 58); put(x, tags, 10 + n % 10, ones, 58); };
    await fetch_();
    return this.ask(node, done => {
      const zones = Array.from({ length: 12 }, (_, k) => { const [x, y] = spot(k); return this.zone(x - 56, y - 44, 112, 88, '', () => view(k), () => { if (at !== k) { at = k; this.click(1); } stop(); }); });
      // One tab stop for the whole grid; the arrow keys move inside it.
      const stop = () => zones.forEach((z, k) => { z.tabIndex = k === at ? 0 : -1; }), table = el('div', { role: 'grid', ariaLabel: 'Pictures' }, ...[0, 4, 8].map(r => el('div', { role: 'row' }, ...zones.slice(r, r + 4).map(z => el('div', { role: 'gridcell' }, z)))));
      const name = () => zones.forEach((z, k) => { const i = page * 12 + k; z.hidden = i >= list.length; z.setAttribute('aria-label', i < list.length ? `Picture ${i + 1}${seen(i) ? '' : ', not seen yet'}` : ''); z.parentNode.hidden = z.hidden; });
      const focus = () => { stop(); zones[at].focus({ preventScroll: true }); };
      const press = (b, sound, then) => { if (pressed) return; pressed = b; this.click(sound); setTimeout(() => { pressed = null; then(); }, frames(8)); };
      const turn = by => { if (page + by < 0 || page + by >= pages) return; press(by < 0 ? 'before' : 'after', 14, async () => { page += by; while (at >= count()) at -= 4; small = []; name(); sides(); focus(); await fetch_(); }); };
      const leave = () => press('leave', 3, () => done(0)), before = this.zone(163, 396, 96, 32, 'Previous page', () => turn(-1)), after = this.zone(381, 396, 96, 32, 'Next page', () => turn(1)), quit = this.zone(264, 396, 112, 32, 'Back', leave), sides = () => { before.disabled = page === 0; after.disabled = page === pages - 1; };
      const view = async k => {
        at = k; const i = page * 12 + k; if (!seen(i)) { this.click(4); return; } if (open) return; this.click(11); open = { alpha: 0, by: 0.05 }; const sprite = await game.art.load(list[i][2]); open.reel = new Reel(sprite, 0);
        const shut = () => { if (!open || open.by < 0) return; this.click(3); open.by = -0.05; }, cover = this.zone(0, 0, 640, 448, `Picture ${i + 1}. Close`, shut, () => {}); for (const z of node.children) z.inert = true; node.append(cover); cover.focus(); this.handlers.push({ move: () => {}, back: shut }); open.end = () => { cover.remove(); for (const z of node.children) z.inert = false; this.handlers.pop(); open = null; focus(); };
      };
      const move = dir => {
        if (dir === 'before' || dir === 'after') return turn(dir === 'before' ? -1 : 1); const n = count(), row = at - at % 4; let to = at; if (dir === 'left') to = row + (at + 3) % 4; if (dir === 'right') to = row + (at + 1) % 4; if (dir === 'up') to = (at + 8) % 12; if (dir === 'down') to = (at + 4) % 12;
        if (to >= n) to = dir === 'left' ? n - 1 : dir === 'right' ? row : dir === 'up' ? to - 4 * Math.ceil((to - n + 1) / 4) : to % 4; if (to !== at) { this.click(1); at = to; } focus();
      };
      node.append(this.board((x, t) => {
        back.advance(t); back.draw(x, 0, 0); put(x, grid, 0, 320, 233); put(x, tags, 0, 32, 8); put(x, tags, pressed === 'before' ? 3 : page ? 1 : 2, 163, 396); put(x, tags, pressed === 'after' ? 6 : page < pages - 1 ? 4 : 5, 381, 396); put(x, tags, pressed === 'leave' ? 8 : 7, 264, 396); put(x, tags, 9, 482, 40); digits(x, page + 1, 542, 558); digits(x, pages, 586, 602);
        pulse = (pulse + t * 0.05) % 2;
        for (let k = 0; k < count(); k++) {
          const [px, py] = spot(k), s = small[k], have = seen(page * 12 + k); x.save(); if (k !== at) x.filter = 'brightness(.75)'; if (s) put(x, s, 0, px, py); else if (!have) put(x, bits, 0, px, py); x.restore();
          if (k === at) { x.save(); x.filter = `brightness(${1 + (pulse < 1 ? pulse : 2 - pulse) * 0.6})`; put(x, bits, 2, px, py); x.restore(); }
        }
        if (open?.reel) { open.alpha = clamp(open.alpha + open.by * (this.calm ? 20 : t), 0, 1); open.reel.advance(t); open.reel.draw(x, 0, 0, { alpha: open.alpha }); if (open.by < 0 && !open.alpha) open.end(); }
      }), table, before, quit, after); name(); sides(); focus(); this.handlers[0].move = move; this.handlers[0].back = leave;
    }, { fade: [frames(10), frames(20)] });
  }

  // The original options: four steps for each kind of sound, three speeds for the text.
  async settings() {
    const { game } = this, [bg, art] = await this.load('OPT_BG01', 'OPT01'), node = el('div'), reel = {}, get = n => (reel[n] ??= new Reel(art, n)); let row = 0, col = game.step(ROWS[0]);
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

  // The original save and load screen: one long row of slots that slides past. Loading also shows the saves the game made by itself.
  async row(saving) {
    const { game } = this, [art, empty, full, chosen] = await this.load('SL02', 'SL_ICON1', 'SL_ICON2', 'SL_ICON3'), node = el('div'); let rows = game.slots(saving), at = 0, cancel = false, shift = 0, goal = null; const n = rows.length, reels = {};
    const newest = rows.reduce((a, r, i) => (r.save && (a < 0 || r.save.date > rows[a].save.date) ? i : a), -1); at = Math.max(0, newest); const off = i => { const k = ((i - at) % n + n) % n; return k > n / 2 ? k - n : k; };
    return this.ask(node, done => {
      const subject = this.words('', 192, 374, 22, 24.2, '#aee7ff'), comment = this.words('', 48, 400, 22, 24.2, '#aee7ff'), note = place(el('p', { className: 'caption', lang: 'en' }), 330, 36, 288, 24);
      const zones = rows.map((r, i) => this.zone(0, 130, 66, 176, '', () => (i === at && !goal ? pick() : slide(off(i))), () => { cancel = false; lay(); })); for (const z of zones) z.onpointermove = null;
      const leave = sound => { this.click(sound); done(0); }, quit = this.zone(488, 392, 128, 32, 'Cancel', () => leave(2), () => { if (!cancel) { cancel = true; this.click(1); lay(); } });
      const lay = () => {
        const s = rows[at].save, moving = goal || shift; zones.forEach((z, i) => { const k = off(i); z.style.setProperty('--x', 171 + 70 * k); z.hidden = k < -2 || k > 6; z.tabIndex = k ? -1 : 0; z.setAttribute('aria-label', `${rows[i].label}: ${rows[i].save ? `${rows[i].save.title}, ${new Date(rows[i].save.date).toLocaleString('en')}` : 'empty'}`); });
        subject.textContent = moving || cancel || !s ? '' : (s.subject ?? s.title); comment.textContent = moving || cancel || !s ? '' : stamp(s.date); note.textContent = moving || cancel || !rows[at].own ? '' : rows[at].label;
      };
      const stamp = d => { const t = new Date(d), p = v => String(v).padStart(2, ' '); return `${t.getFullYear()}/${p(t.getMonth() + 1)}/${p(t.getDate())} ${p(t.getHours())}:${String(t.getMinutes()).padStart(2, '0')}`; };
      const slide = by => { if (!by) return; if (goal) { if (Math.sign(by) === goal.dir && goal.left < 4) goal.left++; return; } cancel = false; goal = { left: Math.abs(by), dir: Math.sign(by) }; next(); }, next = () => { at = (at + goal.dir + n) % n; shift = 70 * goal.dir; this.click(1); lay(); if (this.calm) settle(); }, settle = () => { shift = 0; if (--goal.left > 0) next(); else { goal = null; lay(); zones[at].focus({ preventScroll: true }); } };
      const pick = async () => {
        const r = rows[at]; if (!saving && !r.save) { this.click(4); return; } this.click(2); if (await this.box(saving ? (r.save ? 'over' : 'save') : 'load', node)) return;
        if (!saving) { game.load(r.n); return; } const failed = game.store(r.n, game.point); if (failed) note.textContent = failed; rows = game.slots(saving); lay(); if (failed) note.textContent = failed;
      };
      let spare = 0; node.append(this.board((x, t) => {
        const put = (f, px, py) => { const g = art.frames[f]; x.drawImage(g.img, px + g.x, py + g.y); }; for (spare += t; spare >= 1 && goal; spare--) { shift -= Math.sign(shift) * 14; if (!shift) settle(); } spare %= 1;
        put(1, 0, 88); const still = !goal && !cancel; for (let i = 0; i < n; i++) { const k = off(i), px = 204 + 70 * k + shift; if (px < -80 || px > 720) continue; const has = rows[i].save ? 1 : 0; if (!k && still) { const r = (reels[`${i},${has}`] ??= new Reel(chosen, i + 30 * has)); r.advance(t); r.draw(x, px, 218); } else { const g = (has ? full : empty).frames[i]; x.drawImage(g.img, px + g.x, 218 + g.y); } }
        put(0, 0, 340); put(saving ? 2 : 3, 16, 16); put(still ? 7 : 6, 0, 88); put(cancel ? 5 : 4, 488, 392);
      }), ...zones, quit, subject, comment, note); lay(); zones[at].focus({ preventScroll: true });
      node.onwheel = e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) > 12) slide(Math.sign(d)); };
      this.handlers[0].move = dir => { if (dir === 'left' || dir === 'right') { if (!cancel) slide(dir === 'left' ? -1 : 1); } else if (cancel) { this.click(1); zones[at].focus({ preventScroll: true }); } else if (!goal) quit.focus(); }; this.handlers[0].back = () => leave(3);
    }, { fade: [frames(10), frames(10)] });
  }

  // ---- The page's own windows, opened from the button bar. They are not part of the original game.
  dialog(title, ...body) {
    document.querySelector('dialog[open]')?.close(); const d = el('dialog', { lang: 'en' }), head = el('h2', { textContent: title, id: 'dialog-title' }), close = el('button', { type: 'button', textContent: 'Close', className: 'close' }); d.setAttribute('aria-labelledby', 'dialog-title');
    close.onclick = () => d.close(); d.append(el('header', {}, head, close), ...body); d.onclose = () => { d.remove(); this.game.resume(); }; d.onclick = e => { if (e.target === d) d.close(); }; document.body.append(d); d.showModal(); return d;
  }
  saves(mode) {
    const { game } = this, list = el('ol', { className: 'slots' }), saving = mode === 'save', can = game.canSave(); let armed = null;
    const note = el('p', { role: 'status', textContent: !saving ? 'Pick a save to continue from.' : can ? 'Pick a slot. Saves stay in this browser.' : 'You can save whenever the game is waiting for you: at a line of text, a choice or the map.' });
    const d = this.dialog(saving ? 'Save' : 'Load', note, list), rows = () => { const r = game.slots(false); return [...r.filter(s => s.own), ...r.filter(s => !s.own)]; };
    const draw = () => list.replaceChildren(...rows().map(({ n, label, own, save: s }, i) => {
      const b = el('button', { type: 'button' }); b.disabled = saving ? !can || own : !s;
      const pic = el('img', { width: 160, height: 112, alt: '' }); if (s) pic.src = s.picture; else pic.className = 'empty';
      b.append(pic, el('strong', { textContent: armed === i ? 'Replace this save?' : label }), el('span', { textContent: s ? s.title : 'Empty' }), ...(s ? [el('time', { dateTime: s.date, textContent: new Date(s.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) })] : []));
      b.onclick = () => {
        if (!saving) { d.close(); game.load(n); } else if (s && armed !== i) { armed = i; draw(); list.children[i].firstChild.focus(); } else { const failed = game.save(n); armed = null; note.textContent = failed ?? `Saved in ${label.toLowerCase()}.`; draw(); list.children[i].firstChild.focus(); }
      };
      return el('li', {}, b);
    })); draw();
  }
  options() {
    const { game } = this, form = el('div', { className: 'options' }), row = (label, input, after) => { const id = `option-${label.toLowerCase().replace(/\W/g, '-')}`; input.id = id; form.append(el('label', { htmlFor: id, textContent: label }), input, after ?? el('span')); };
    for (const [kind, label] of [['music', 'Music'], ['voice', 'Voices'], ['effects', 'Sound effects']]) {
      const out = el('output', { textContent: `${Math.round(game.sound.level[kind] * 100)}%` }), i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: game.sound.level[kind] * 100 });
      i.oninput = () => { game.sound.volume(kind, i.value / 100); out.textContent = `${i.value}%`; game.remember(); }; i.onchange = () => { if (kind === 'effects') game.sound.click(2); }; row(label, i, out);
    }
    const speed = el('select'); for (const [v, t] of [[4, 'Slow'], [2, 'Normal'], [0, 'All at once']]) speed.append(el('option', { value: v, textContent: t, selected: game.settings.speed === v })); speed.onchange = () => { game.settings.speed = +speed.value; game.remember(); }; row('Text speed', speed);
    if (game.translation) { const tongue = el('select'); for (const [v, t] of [['en', 'English'], ['ja', 'Japanese']]) tongue.append(el('option', { value: v, textContent: t, selected: game.settings.language === v })); tongue.onchange = () => { game.speak(tongue.value); game.remember(); }; row('Story language', tongue, el('span', { textContent: '' })); form.append(el('p', { textContent: 'A new language starts with the next line.' })); }
    const quit = el('button', { type: 'button', textContent: 'Back to title screen' }), d = this.dialog('Options', form, el('footer', {}, quit)); quit.onclick = () => { d.close(); game.toTitle(); };
  }
  // The game's own history: 18 lines over a shade that darkens towards the bottom, moved a line at a time.
  history() {
    const open = document.querySelector('dialog[open]'), again = open?.classList.contains('history'); open?.close(); if (again) return;
    const { log } = this.game.messages, lines = el('p', { className: 'lines', textContent: log.join('\n') || 'Nothing has been said in this scene yet.' }), d = el('dialog', { className: 'history', tabIndex: 0 }, lines); d.setAttribute('aria-label', 'Earlier lines'); lines.lang = !log.length || this.game.english ? 'en' : 'ja';
    const by = n => { lines.scrollTop += n * lines.clientHeight / 18; };
    d.onkeydown = e => {
      const n = { ArrowUp: -1, ArrowDown: 1, PageUp: -17, PageDown: 17 }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); by(n); } else if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); d.close(); }
    };
    d.onclick = () => { if (getSelection().isCollapsed) d.close(); }; d.onclose = () => { d.remove(); this.game.resume(); if (!document.querySelector('dialog[open]')) document.getElementById('next').focus({ preventScroll: true }); };
    document.getElementById('stage').append(d); d.show(); d.focus({ preventScroll: true }); lines.scrollTop = lines.scrollHeight;
  }
}
