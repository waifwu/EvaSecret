// Lists what the disc holds but the game never uses, for Extra's Cut Content (js/cut.js): writes data/cut.json with the names of the
// pictures, music, sounds and voice clips. A file counts as used when a part of the script that can be reached asks for it, or the
// program or this player does. The scenes that never play are written out by hand in js/cut-words.js, and so are the movies.
// Usage: node web/tools/cut_content.mjs <SLPM_665.69>
import fs from 'node:fs';
import { Script, Vars } from '../js/vm.js';
import { Story } from '../js/flow.js';
import { OPENS } from '../js/console.js';
import { musicFile, effectFile } from '../js/sound.js';
import { SCENES } from '../js/cut-words.js';
const web = new URL('../', import.meta.url), at = p => new URL(p, web), json = n => JSON.parse(fs.readFileSync(at(`data/${n}`), 'utf8')), key = f => f.split(/[\\/]/).pop().replace(/[.;].*$/, '').toUpperCase();
const g2 = fs.readFileSync(at('data/SOE.G2')), script = new Script(g2.buffer.slice(g2.byteOffset, g2.byteOffset + g2.length)), vars = new Vars(json('vars.json')), story = new Story(script, vars), s = story.steps, names = vars.table2('cardStrInfo');
const starts = [...script.labels.values()].sort((a, b) => a - b), end = from => story.index(starts.find(a => a > from) ?? Infinity);

// Everything the game can reach: from its start and from every scene on a story map, not into the developers' menus or the cut scenes.
const seen = new Uint8Array(s.length), closed = new Set(['DebugGameMenu', 'DebugGameMenu2', 'DebugGameMenu3', 'SELECT_CHAPTER1', 'SELECT_CHAPTER2', 'SELECT_CHAPTER3', 'SenarioTestStart', 'DataTestStart', 'DevTestStart'].map(l => script.labels.get(l)));
const cut = SCENES.map(({ label, from }) => from ?? script.labels.get(label)), whole = SCENES.filter(c => !c.from).map(c => c.label), todo = [], go = to => { if (!closed.has(to) && !cut.includes(to)) todo.push(story.index(to)); };
for (const label of ['START', 'SC_GAMEOVER', ...story.chapters.flatMap(ch => ch.stages.flat()).map(c => names[c]).filter(l => !whole.includes(l))]) go(script.labels.get(label));
while (todo.length) for (let i = todo.pop(); i < s.length && !seen[i] && !cut.includes(s.at[i]); i++) {
  seen[i] = 1; const o = s.op[i], n = s.n[i]; if (o === 0x07) { go(n); break; } if (o === 0x08 || o === 0x09 || o === 0x0a || o === 0x13) go(n);
  if (o === 0x0e || o === 0x15) break; if (story.developers(i)) { go(s.n[i + 5]); break; }
}
for (const from of cut) { const a = story.index(from), b = end(from); if (seen.subarray(a, b).includes(1)) throw new Error(`The scene at ${from.toString(16)} is not cut: the game reaches it`); }

// The files each command names, and whether the cut scenes play the clip: those are heard there.
const used = { picture: new Set(), voice: new Set(), sound: new Set() }, there = new Set();
for (let i = 0; i < s.length; i++) {
  if (s.op[i] !== 0x05) continue; const id = s.n[i], args = []; for (let j = i - 1; j > 0 && s.op[j] !== 0x06 && i - j < 40; j--) if (s.op[j] === 0x02) args.unshift(story.text(j));
  if (id === 0x1620 && cut.some(from => s.at[i] >= from && i < end(from))) there.add(parseInt(args[0], 10));
  if (!seen[i]) continue; for (const a of args) if (/\.spd/i.test(a)) used.picture.add(key(a));
  if (args[0] === undefined) continue; if (id === 0x1620) used.voice.add(parseInt(args[0], 10)); if (id === 0x1681) used.sound.add(musicFile(args[0])); if (id === 0x1601) used.sound.add(effectFile(args[0]));
}
// Pictures the program itself, this player or the tables of cards and chapters ask for. CARD_INFO_IMAGE belongs to a screen that was dropped.
const own = fs.readdirSync(at('js/')).filter(f => !f.startsWith('cut')).map(f => fs.readFileSync(at(`js/${f}`), 'utf8')).join('\n') + fs.readFileSync(at('index.html'), 'utf8'), program = fs.readFileSync(process.argv[2]).toString('latin1').toUpperCase();
for (const row of [...json('album.json'), ...Object.values(OPENS)]) for (const n of row) used.picture.add(n);
for (const c of vars.table.consts) if (c.type === 'string' && c.name !== 'CARD_INFO_IMAGE') for (const v of c.values) if (/\.spd/i.test(v)) used.picture.add(key(v));
const pictures = Object.keys(json('images.json')).filter(k => !used.picture.has(k) && !new RegExp(`\\b${k}\\b`).test(own) && !new RegExp(`(^|[^A-Z0-9_])${k}\\.SPD`).test(program));
const sounds = d => fs.readdirSync(at(`assets/sound/${d}`)).filter(f => /\.adx$/.test(f)).sort().map(f => `${d}/${f}`).filter(p => !used.sound.has(p)), voices = json('voices.json').filter((v, i) => v && !used.voice.has(i) && !there.has(i));
const out = { pictures, music: sounds('BGM'), effects: sounds('ENV_SE'), voices }; fs.writeFileSync(at('data/cut.json'), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${v.length} ${k}`).join(', '));
