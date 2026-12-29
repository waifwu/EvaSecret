// Extra's Cut Content: what the disc holds but the game never shows. A window on the left picks the kind, one on the right lists it: the
// scenes that never play, which can be read here, the pictures by kind, which open in a grid like the album's, the movies, the sounds,
// and notes on what is left. Both windows are the ones the story's choices use. The words are in cut-words.js, the files in data/cut.json.
import { el, place, shape, frames } from './screens.js';
import { voiceFile } from './sound.js';
import { SCENES, MOVIES, PICTURES, SOUNDS, NOTES, WORDS, say } from './cut-words.js';
const ROWS = 8, ROW = 26, TOP = 72, KINDS = { x: 104, w: 144 }, LIST = { x: 414, w: 384 }; // the two windows: their middles, and how wide a row is inside
const PLAIN = '#eba794', LIT = '#fff', HERE = '#ffeecf', NONE = { pictures: [], music: [], effects: [], voices: [] };
let job = null;
const files = () => (job ??= fetch('data/cut.json').then(r => { if (!r.ok) throw new Error('data/cut.json is missing'); return r.json(); }).catch(e => { job = null; console.warn(e.message); return NONE; }));
const kindOf = name => PICTURES.findIndex(([names]) => names.test(name)), clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Breaks a text into lines no wider than `width` at this size: between words, or in Japanese between any
// two characters, but not before a mark that closes or after one that opens.
const ruler = document.createElement('canvas').getContext('2d');
function wrap(text, width, size, tongue) {
  ruler.font = tongue === 'ja' ? `500 ${size}px "Inter", "Noto Sans JP"` : `500 ${size * 0.9}px "Inter"`; const parts = tongue === 'ja' ? text.match(/[「（]*(?:\w+|.)[、。」）！？：／]*/gu) ?? [] : text.split(/(?<= )/), lines = ['']; // .words in style.css
  for (const part of parts) { if (lines.at(-1) && ruler.measureText((lines.at(-1) + part).trimEnd()).width > width) lines.push(''); lines[lines.length - 1] += part; } return lines;
}

// Answers the scene to play, or null to go back to Extra. It opens where the player left it (`game.cutSpot`).
export async function cutContent(screens) {
  const { game } = screens, { sound } = game; game.cutBack = false; // back from a scene: noted once, so that a failure here cannot keep bringing the player back
  const [art, title, have] = await Promise.all([screens.load('AL_00', 'AL_02', 'W_SLCT'), screens.own('CUT'), game.current(files())]);
  const menuMusic = sound.playing.get('music')?.path, quiet = () => { sound.stop('cut'); if (sound.playing.get('music')?.path === menuMusic) return; if (menuMusic) sound.play('music', 'music', menuMusic); else sound.stop('music'); };
  for (;;) {
    const pick = await list(screens, art, title, have, quiet); if (pick?.scene || !pick) { quiet(); return pick?.scene ?? null; }
    if (pick.movie) { quiet(); await screens.film(game.video(pick.movie[0]), say(pick.movie[2], 'en')); }
    else { const names = have.pictures.filter(p => kindOf(p) === pick.pictures); await screens.album({ list: names.map(n => [n, n, n]), title, name: () => say(PICTURES[pick.pictures][1], game.tongue) }); }
  }
}

function list(screens, [bg, tags, slct], title, have, quiet) {
  const { game } = screens, { sound } = game, spot = game.cutSpot ??= { tab: 0, group: -1, at: 0 }, t = words => say(words, game.tongue);
  // What the list holds: for each entry its name, a note, and what selecting it does: an answer (`pick`), a group to open or a sound to play.
  const entries = () => {
    const { tab, group } = spot; if (tab === 0) return SCENES.map(scene => ({ name: scene.name, note: `${t(scene.note)} ${t(WORDS.lines)(scene.lines)}`, pick: { scene } }));
    if (tab === 1) return PICTURES.map(([, name], i) => ({ name, note: t(WORDS.pictures)(have.pictures.filter(p => kindOf(p) === i).length), pick: { pictures: i } }));
    if (tab === 2) return MOVIES.map(movie => ({ name: movie[2], note: t(WORDS.movie)(movie[0], clock(movie[1])), pick: { movie } }));
    if (tab === 4) return [];
    const clips = ([from, names]) => have[from].filter(n => names.test(n)); if (group < 0) return SOUNDS.map((s, i) => ({ name: s[2], note: `${t(s[3])} ${t(WORDS.clips)(clips(s).length)}`, group: i }));
    const s = SOUNDS[group]; return clips(s).map(n => { const file = n.replace(/^.*\/|\.adx$/g, ''); return { name: [file, file, file], note: `${t(s[2])}. ${t(WORDS.sound)}`, kind: { music: 'music', effects: 'effects', voices: 'voice' }[s[0]], path: s[0] === 'voices' ? voiceFile(n) : n }; });
  };
  const node = el('div', { className: 'relabel', role: 'group', ariaLabel: 'Cut content' }), kinds = el('div', { role: 'group', ariaLabel: 'Kinds' }), group = el('div', { role: 'group', ariaLabel: 'List' }), text = el('div'); screens.ink(text);
  let all = [], shown = [], across = 1, page = 0, pages = 1, pressed = null, heard = null, lit = null;
  return screens.ask(node, done => {
    const press = (b, n, then) => { if (pressed) return; pressed = b; screens.click(n); setTimeout(() => { pressed = null; then(); }, frames(8)); };
    const leave = () => press('leave', 3, () => { if (spot.group < 0) { done(null); return; } const was = spot.group; spot.group = -1; open(was); });
    const turn = (by, to) => { if (page + by < 0 || page + by >= pages) return; press(by < 0 ? 'before' : 'after', 14, () => open(to ?? (page + by) * ROWS * across)); };
    const before = shape(screens.zone(163, 396, 96, 32, 'Previous page', () => turn(-1)), '3.5% 35%, 11% 10%, 97.5% 10%, 97.5% 96%, 11% 96%, 3.5% 75%'), after = shape(screens.zone(381, 396, 96, 32, 'Next page', () => turn(1)), '2.5% 10%, 89% 10%, 96.5% 35%, 96.5% 75%, 89% 96%, 2.5% 96%'), quit = shape(screens.zone(264, 396, 112, 32, 'Back', leave), '3% 10%, 97% 10%, 97% 96%, 3% 96%');
    // The words of both windows, in the language shown, and of the entry selected.
    const line = (s, x, y, color, size = 17) => screens.words(s, x, y + size / 2, size, 20, color, 'mid');
    const write = () => {
      const color = (b, plain) => (b === lit ? LIT : plain), out = [...kinds.children].map((b, i) => line(t(WORDS.tabs[i]), KINDS.x, TOP + 22 + ROW * (i + 0.5), color(b, i === spot.tab ? HERE : PLAIN)));
      shown.forEach((e, i) => { const b = group.children[i], size = across > 1 ? 15 : 17; out.push(line(t(e.name), b.mid[0], b.mid[1], color(b, heard && heard === e.path ? HERE : PLAIN), size)); });
      const left = LIST.x - LIST.w / 2; const say_ = (s, y, size, high) => { for (const row of wrap(s, LIST.w, size, game.tongue)) { out.push(screens.words(row, left, y + size / 2, size, high, HERE)); y += high; } return y; };
      if (spot.tab === 4) { let y = TOP + 32; for (const n of NOTES) y = say_(t(n), y, 16, 19) + 8; } else if (shown.length) say_(shown[spot.at - page * ROWS * across]?.note ?? '', 344, 16, 19);
      text.replaceChildren(...out, text.querySelector('canvas'));
    };
    node.relabel = () => { all = entries(); shown = all.slice(page * ROWS * across, (page + 1) * ROWS * across); write(); };
    const aim = b => { if (lit === b) return; if (lit && b) screens.click(1); lit?.classList.remove('lit'); lit = b; b?.classList.add('lit'); write(); };
    const focus = b => { b?.focus({ preventScroll: true }); b?.onfocus?.(); }; for (const b of [before, quit, after]) b.onfocus = () => aim(null); // told by hand too, as the browser says nothing while its window is in the background
    const row = (x, y, w, label, pick, then) => { const b = screens.zone(x - w / 2, y, w, ROW, label, pick, () => { then?.(); aim(b); }); b.classList.add('pick'); b.mid = [x, y + ROW / 2]; return b; };
    // A sound plays until it ends, or is selected again, or another is, or the player goes elsewhere. An effect or a track that loops goes on.
    const hear = ({ kind, path }) => {
      const again = heard === path; quiet(); heard = null; if (!again) { heard = path; const slot = kind === 'music' ? 'music' : 'cut', p = sound.play(kind, slot, path); p.ended.then(() => { if (heard !== path || sound.playing.get(slot) === p) return; heard = null; if (kind === 'music' && !p.stopped) quiet(); if (node.isConnected) write(); }); } write();
    };
    const choose = i => { if (pressed || node.inert) return; const e = shown[i]; spot.at = page * ROWS * across + i; if (e.path) { hear(e); return; } screens.click(2); if (e.group !== undefined) { spot.group = e.group; open(0); } else done(e.pick); };
    // The list from entry `at` on, or the page that holds it, with that entry selected.
    const open = at => {
      if (heard) { quiet(); heard = null; } all = entries(); across = spot.tab === 3 && spot.group >= 0 ? 3 : 1; const per = ROWS * across; pages = Math.max(1, Math.ceil(all.length / per)); spot.at = Math.max(0, Math.min(all.length - 1, at)); page = Math.floor(spot.at / per); shown = all.slice(page * per, (page + 1) * per);
      const w = LIST.w / across; lit?.classList.remove('lit'); lit = null; group.replaceChildren(...shown.map((e, i) => row(LIST.x - LIST.w / 2 + w * (i % across + 0.5), TOP + 22 + ROW * Math.floor(i / across), w, say(e.name, 'en'), () => choose(i), () => { spot.at = page * per + i; })));
      [...kinds.children].forEach((b, i) => b.setAttribute('aria-pressed', i === spot.tab)); before.hidden = after.hidden = pages < 2; before.disabled = !page; after.disabled = page === pages - 1; write(); focus(group.children[spot.at - page * per] ?? kinds.children[spot.tab]);
    };
    const kind = i => { if (pressed) return; screens.click(2); if (i === spot.tab && spot.group < 0) { focus(group.children[0]); return; } Object.assign(spot, { tab: i, group: -1 }); open(0); };
    kinds.append(...WORDS.tabs.map((name, i) => row(KINDS.x, TOP + 22 + ROW * i, KINDS.w, say(name, 'en'), () => kind(i))));
    const window_ = (x, base, cx, rows) => { const put = (f, y) => { const g = slct.frames[base + f]; x.drawImage(g.img, cx + g.x, y, g.w, g.h); }; put(0, TOP); for (let i = 0; i < rows; i++) put(1, TOP + 22 + ROW * i); put(2, TOP + 22 + ROW * rows); };
    node.append(screens.board(x => {
      x.drawImage(bg.frames[0].img, 0, 0, 640, 448); const head = title.frames[2], k = Math.min(1, 300 / head.w), put = (f, px, py) => { const g = tags.frames[f]; x.drawImage(g.img, px + g.x, py + g.y, g.w, g.h); }; x.drawImage(head.img, 24, 8, head.w * k, head.h * k);
      window_(x, 3, KINDS.x, kinds.childElementCount); window_(x, 6, LIST.x, spot.tab === 4 ? ROWS : Math.ceil(shown.length / across));
      const on = (b, name) => pressed === name || document.activeElement === b; put(on(quit, 'leave') ? 8 : 7, 264, 396); if (pages < 2) return; put(on(before, 'before') ? 3 : page ? 1 : 2, 163, 396); put(on(after, 'after') ? 6 : page < pages - 1 ? 4 : 5, 381, 396);
      put(9, 482, 40); const digits = (n, tens, ones) => { if (n > 9) put(10 + Math.floor(n / 10), tens, 58); put(10 + n % 10, ones, 58); }; digits(page + 1, 542, 558); digits(pages, 586, 602);
    }), kinds, group, text, before, quit, after); open(spot.at);
    const move = dir => {
      if (dir === 'before' || dir === 'after') { turn(dir === 'before' ? -1 : 1); return; } const now = document.activeElement, k = [...kinds.children].indexOf(now), i = [...group.children].indexOf(now), per = ROWS * across;
      if (k >= 0) { if (dir === 'right') { if (k !== spot.tab) kind(k); else focus(group.children[spot.at - page * per] ?? group.children[0]); } else if (dir === 'up') focus(kinds.children[k - 1]); else if (dir === 'down') focus(kinds.children[k + 1] ?? quit); return; }
      if (i >= 0) {
        if (dir === 'left') focus(i % across ? group.children[i - 1] : kinds.children[spot.tab]); else if (dir === 'right') { if (i % across < across - 1) focus(group.children[i + 1]); }
        else if (dir === 'up') { if (i >= across) focus(group.children[i - across]); else turn(-1, page * per - across + i); } else if (i + across < shown.length) focus(group.children[i + across]); else if (page < pages - 1) turn(1, (page + 1) * per + i % across); else focus(quit); return;
      }
      const bar = [before, quit, after].filter(b => !b.hidden && !b.disabled), j = bar.indexOf(now); if (dir === 'up' || j < 0) focus(group.lastElementChild ?? kinds.children[spot.tab]); else if (dir !== 'down') focus(bar[j + (dir === 'left' ? -1 : 1)]);
    };
    Object.assign(screens.handlers[0], { move, back: leave, drag: { axis: 'x', step: 60, once: true, within: x => node.contains(x), go: by => { turn(by); return true; } } }); // a page a swipe, as in the album
  }, { fade: [frames(10), frames(10)] });
}
