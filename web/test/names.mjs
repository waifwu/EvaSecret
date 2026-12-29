// Checks, letter for letter, that every file the player can ask for is in web/ under exactly that name. The Mac's disk ignores capitals, so
// the local server finds "Sts061.mp4" for "STS061.mp4"; a web host such as Cloudflare does not, and there the player would miss the file.
// The addresses are made with the player's own functions (picture and Art.key in art.js, the file names in sound.js), from the lists it
// reads (images.json, voices.json, en.json, es.json) and from the names the script itself holds. It needs the game's files, which stay out
// of git. Usage: node web/test/names.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { picture, Art } from '../js/art.js';
import { musicFile, effectFile, voiceFile } from '../js/sound.js';
import { MOVIES } from '../js/cut-words.js';

const web = path.dirname(path.dirname(fileURLToPath(import.meta.url))), read = f => fs.readFileSync(path.join(web, f), 'utf8');
const files = new Set();
(function walk(d) { for (const e of fs.readdirSync(path.join(web, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) walk(p); else files.add(p); } })('');
const lower = new Map([...files].map(p => [p.toLowerCase(), p]));
const wrongCase = [], missing = [], notes = [], counts = new Map();
const want = (p, from) => {
  counts.set(from, (counts.get(from) ?? 0) + 1); if (files.has(p)) return;
  const other = lower.get(p.toLowerCase()); (other ? wrongCase : missing).push(`${p}${other ? `  (on disk: ${other})` : ''}  <- ${from}`);
};
const json = n => JSON.parse(read(`data/${n}`)), file = url => decodeURIComponent(url); // the player's addresses are URL-encoded; the files are not
const shown = (f, folder, from) => want(file(picture(f, folder)), from); // at the address picture() in art.js makes, in assets/2x

// The file names the script holds. Its strings are stored with each byte raised by the string's length and its place in it (Script.str in
// vm.js); every place a string could start is tried, and what reads as a file name is kept.
const script = fs.readFileSync(path.join(web, 'data/SOE.G2')), named = new Set();
for (let p = 0; p + 4 < script.length; p++) {
  const n = script.readInt32LE(p); if (n < 5 || n > 64 || p + 4 + n > script.length) continue;
  let s = ''; for (let i = 0; i < n; i++) { const c = (script[p + 4 + i] - n - i) & 255; if (c === 0 && i === n - 1) break; if (c < 32 || c > 126) { s = null; break; } s += String.fromCharCode(c); }
  if (s && /^[\w\\/.-]+\.(?:spd|sfd)$/i.test(s)) named.add(s);
}

// Pictures: every frame images.json lists, under the address art.js makes for it, and an entry there for every picture the script names.
const images = json('images.json');
for (const [key, info] of Object.entries(images)) for (const [f] of info.f) if (f) shown(f, '', 'pictures (images.json)'); else notes.push(`${key} in images.json has a frame with no file; nothing may show it`);
for (const s of named) if (/\.spd$/i.test(s)) { counts.set('pictures the script names, in images.json', (counts.get('pictures the script names, in images.json') ?? 0) + 1); if (!images[Art.key(s)]) missing.push(`images.json entry ${Art.key(s)}  <- the script's ${s}`); }
// The pause menu's plates, which screens.js lists apart from images.json: the panel, then two plates (lit and unlit) for each of its PLATES.
const plates = /const PLATES = \[([^\]]*)\]/.exec(read('js/screens.js'))[1].match(/'[^']*'/g).length;
for (let i = 0; i < 1 + 2 * plates; i++) shown(`PAUSE_${String(i).padStart(2, '0')}.png`, '', 'pause plates (screens.js)');
// The player's own sprites (OWN in screens.js), drawn for it in each language, each under that language's folder.
for (const [, f] of /^const OWN = (\{.*\});/m.exec(read('js/screens.js'))[1].matchAll(/'(\w+\.png)'/g)) for (const t of ['en', 'es', 'ja']) shown(f, `${t}/`, "the player's own sprites (OWN in screens.js)");
// Movies: the script's, by the name game.js asks for (Art.key, then .mp4), and each translation's own versions.
for (const s of named) if (/\.sfd$/i.test(s)) want(`assets/movie/${Art.key(s)}.mp4`, 'movies the script plays');
for (const [name] of MOVIES) want(`assets/movie/${name}.mp4`, 'movies of Cut Content (cut-words.js)');
for (const t of ['en', 'es']) {
  const tr = json(`${t}.json`);
  for (const f of tr.art ?? []) shown(f, `${t}/`, `redrawn pictures (${t}.json)`);
  for (const m of tr.movies ?? []) want(`assets/movie/${t}/${m}.mp4`, `redrawn movies (${t}.json)`);
}
// Sound: the voices voices.json lists. Music and effects the script names by number, worked out only as it runs, so here each such file on
// disk must have the name sound.js makes of its number; that a number the script plays has a file is checked only along the routes test/lookahead.mjs plays.
for (const v of json('voices.json')) if (v) want(`assets/sound/${voiceFile(v)}`, 'voices (voices.json)');
for (const p of files) {
  const m = /^assets\/sound\/(BGM|ENV_SE|SYS_SE)\/\D*(\d+)\.adx$/i.exec(p); if (!m) continue;
  const kind = m[1].toUpperCase(); want(`assets/sound/${kind === 'BGM' ? musicFile(m[2]) : effectFile(kind === 'SYS_SE' ? `!${m[2]}` : m[2])}`, 'music and effects, as sound.js names them');
}
// The data files game.js loads first.
for (const [, n] of /^const data = Promise\.all\(\[(.*)$/m.exec(read('js/game.js'))[1].matchAll(/'([\w.-]+\.(?:json|G2))'/g)) want(`data/${n}`, 'data files (game.js)');
// Addresses written out in the pages, the styles and the code.
const sources = [...fs.readdirSync(web).filter(f => /\.(?:html|css)$/.test(f)), ...fs.readdirSync(path.join(web, 'js')).map(f => `js/${f}`)];
const outside = u => /^(?:[a-z]+:|#|\/)/i.test(u) || u.includes('${');
for (const s of sources) {
  const text = read(s), here = path.posix.dirname(s), from = `written in ${s}`;
  const at = (u, base) => want(path.posix.normalize(path.posix.join(base, file(u.split(/[?#]/)[0]))), from);
  if (s.endsWith('.html')) for (const [, u] of text.matchAll(/\s(?:src|href|poster|data-[a-z]+)="([^"]+)"/g)) if (!outside(u) && /\.[A-Za-z0-9]+$/.test(u.split(/[?#]/)[0])) at(u, '.');
  for (const [, u] of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) if (!outside(u)) at(u, s.endsWith('.css') ? here : '.');
  for (const [, u] of text.matchAll(/(?:\bfrom|\bimport\(|new URL\(|new Worker\()\s*['"](\.{1,2}\/[^'"]+)['"]/g)) at(u, here);
  for (const [, u] of text.matchAll(/['"]((?:assets|fonts|data|js)\/[^'"`]+\.[A-Za-z0-9]+)['"]/g)) if (!outside(u)) at(u, '.');
}

const total = [...counts.values()].reduce((a, b) => a + b, 0);
console.log(`Checked ${total} names against ${files.size} files:`); for (const [k, n] of counts) console.log(`  ${String(n).padStart(6)}  ${k}`);
for (const n of notes) console.log(`Note: ${n}`);
if (wrongCase.length) console.log(`\nWrong capitals, which a web host would not find (${wrongCase.length}):\n  ${wrongCase.slice(0, 50).join('\n  ')}`);
if (missing.length) console.log(`\nNot there at all (${missing.length}):\n  ${missing.slice(0, 50).join('\n  ')}`);
if (wrongCase.length || missing.length) process.exitCode = 1; else console.log('\nEvery name is a file under exactly that name.');
