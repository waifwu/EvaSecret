// Plays the script without a browser, answering as a player would, with the prefetcher looking ahead as in the browser: at
// each command, where the game waits for the player and after each answer. Time passes only where the game waits, for the
// player or for a sound, video or pause in the script, so a load counts as ahead only when such a wait came between it and
// the scene's own ask. Reports that for each kind, what was loaded and never asked for, any name that is not a file, and how
// long a look ahead keeps the page busy.
// Usage: node lookahead.mjs [places to visit on the map] [every how many cards to pick the next]
import fs from 'node:fs';
import { Script, VM, Vars, RESULT, CHOICE, strings } from '../js/vm.js';
import { Art } from '../js/art.js';
import { parse } from '../js/stage.js';
import { musicFile, effectFile, voiceFile } from '../js/sound.js';
import { OPENS, deckOf, kindOf, plateOf, movesAfter } from '../js/console.js';
import { ASKS, needKey } from '../js/lookahead.js';
import { Prefetcher } from '../js/prefetch.js';

const web = new URL('../', import.meta.url), data = n => fs.readFileSync(new URL(`data/${n}`, web));
const buf = data('SOE.G2'), script = new Script(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), vars = new Vars(JSON.parse(data('vars.json')));
const images = JSON.parse(data('images.json')), voices = JSON.parse(data('voices.json')), MAX = +(process.argv[2] ?? 12), STRIDE = +(process.argv[3] ?? 7);
const exists = new Map(), real = n => exists.get(n.key) ?? exists.set(n.key, n.kind === 'picture' ? !!images[n.name] : fs.existsSync(new URL(`assets/sound/${n.name}`, web))).get(n.key);

// What the prefetcher loaded and the scene has not asked for yet, with how many waits there had been then; what the scene has asked for once already.
const loaded = new Map(), seen = new Set(), counts = {}, missing = new Set(), failed = new Map(), times = [];
let waits = 0, music = null;
const loader = kind => name => { const key = needKey(kind, name); if (!loaded.has(key)) loaded.set(key, waits); };
const prefetch = new Prefetcher({ script, voices }, { picture: loader('picture'), voice: loader('voice'), effects: loader('effects'), music: loader('music') }, n => n.name !== music);
// The scene asks for this. Only pictures the script shows move the window on; those of the program's own screens do not.
function use(kind, name, shown = true) {
  const key = needKey(kind, name), c = counts[kind] ??= { asked: 0, first: 0, ahead: 0, late: 0 }; c.asked++;
  if (!seen.has(key)) { seen.add(key); c.first++; if (loaded.get(key) < waits) c.ahead++; else if (loaded.has(key)) c.late++; }
  loaded.delete(key); if (shown) prefetch.took(kind, name);
}

let cards = 0, titles = 0, choices = 0, tutorial = false, items = [];
const preset = new Map();
// As the game does it, from the command whose arguments are `raw`, or with none from the next step. `asks`: the player decides here, or has just decided.
function look(raw, asks) {
  const walk = prefetch.ahead(vm, raw, asks, () => ({ vars: vars.copy(), items: [...items], preset: new Map(preset) }));
  walk?.then(() => { times.push([prefetch.busy, prefetch.longest]); for (const n of prefetch.needs) if (!real(n)) missing.add(n.key); for (const e of prefetch.failed) failed.set(e, (failed.get(e) ?? 0) + 1); });
}
// The game waits here, for the player or for time to pass: what was looked ahead to loads meanwhile.
const wait = async () => { await prefetch.walking; await new Promise(r => setImmediate(r)); waits++; };
const asks = raw => { look(raw, true); return wait(); };
function answer(n) {
  if (n === 142) { if (++titles > 1) vm.stopped = true; else vars.write(0, 'int', CHOICE, 0); }
  if (n === 182) { vars.write(0, 'int', CHOICE, tutorial ? 1 : 0); tutorial = true; }
  if (n === 202 || n === 112) vars.write(0, 'int', CHOICE, 0);
  if (n === 122 || n === 222) vars.write(0, 'int', RESULT, 0);
  if (n === 102) {
    const deck = deckOf(vars); if (++cards > MAX || !deck.length) { vm.stopped = true; return; }
    const card = deck[(cards * STRIDE) % deck.length], left = Math.max(0, Math.min(19, vars.get('$te')));
    vars.set('$select_card_result', 0); vars.set('$select_card_no', card); vars.set('$te', movesAfter(left, kindOf(vars, card)));
  }
  look(null, true);
}
const host = {
  text() {},
  command(id, raw) {
    const a = raw.map(x => vm.value(x)); look(raw, false);
    if (strings(vars, id, raw, a)) return;
    switch (id) {
      case 0x1101: case 0x1605: case 0x1621: case 0x16a0: case 0x1901: return wait();
      case 0x1501: { const { file } = parse(a[1], preset); if (file) use('picture', Art.key(file)); return; }
      case 0x15c0: preset.set(a[0], a[1]); return;
      case 0x1601: use('effects', effectFile(a[1])); return;
      case 0x1620: { const clip = voices[parseInt(a[0], 10)]; if (clip) use('voice', voiceFile(clip)); return; }
      case 0x1681: { const path = musicFile(a[0]); if (path !== music) { music = path; use('music', path); } return; }
      case 0x1682: music = null; return;
      case 0x1186: items = []; return;
      case 0x1187: items.push({ value: a[0] }); return;
      case 0x118f: items.push({ jump: a[0] }); return;
      case 0x1103: case 0x1104: case 0x1105: return asks(raw);
      case 0x1188:
        for (const name of OPENS[id]) use('picture', name, false);
        return asks(raw).then(() => { const pick = items[choices++ % items.length]; items = []; if (pick.jump !== undefined) vm.jump(pick.jump); else vars.write(0, 'int', CHOICE, pick.value); look(null, true); });
      case 0xe000:
        for (const name of OPENS[a[0]] ?? []) use('picture', name, false);
        if (a[0] === 101) for (const card of deckOf(vars)) use('picture', Art.key(plateOf(vars, card)), false);
        if (ASKS.includes(a[0])) return asks(raw).then(() => answer(a[0]));
    }
  },
};
const vm = new VM(script, vars, host); vm.goto('START');
look(null, true); await wait(); await vm.run();

const pc = (a, b) => `${b ? Math.round(1000 * a / b) / 10 : 100}%`;
console.log(`Played to ${cards - 1} places on the map, ${vm.steps} steps of the script.`);
for (const [kind, c] of Object.entries(counts)) console.log(`${kind}: ${c.asked} asked for, ${c.first} of them for the first time; of those ${c.ahead} (${pc(c.ahead, c.first)}) loaded ahead, and ${c.late} more asked for ahead with no time to load`);
const waste = [...loaded.keys()].reduce((m, k) => { const kind = k.split('|')[0]; m[kind] = (m[kind] ?? 0) + 1; return m; }, {});
console.log(`Loaded and never asked for: ${JSON.stringify(waste)}`);
const ms = (list, at) => list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * at))].toFixed(1);
console.log(`Look aheads: ${times.length}. Each ran ${ms(times.map(t => t[0]), 0.5)} ms in all at the median, ${ms(times.map(t => t[0]), 0.95)} ms at the 95th percentile and ${ms(times.map(t => t[0]), 1)} ms at most, in stretches of ${ms(times.map(t => t[1]), 1)} ms at most.`);
if (failed.size) console.log(`Ways that ended in an error, and in how many look aheads: ${JSON.stringify(Object.fromEntries(failed))}`);
if (missing.size) { console.log(`Named but not a file: ${[...missing].join(', ')}`); process.exitCode = 1; } else console.log('Every name found is a file.');
