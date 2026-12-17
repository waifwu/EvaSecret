// Checks the script list in index.html's head (<link rel="modulepreload">) against the scripts game.js imports, however deep: it reports
// any import the list lacks and any script it names that game.js no longer imports. Every address the head preloads, script or not, must
// also be a file under exactly that name, capitals included, as a web host has them. Run it after adding or removing an import.
// Usage: node web/test/preload.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.dirname(path.dirname(fileURLToPath(import.meta.url))), read = f => fs.readFileSync(path.join(web, f), 'utf8');
const page = read('index.html'), head = page.slice(0, page.indexOf('</head>'));
const links = rel => [...head.matchAll(new RegExp(`<link rel="${rel}" href="([^"]+)"`, 'g'))].map(m => m[1]);
const listed = new Set(links('modulepreload')), preloaded = [...listed, ...links('preload')];

// game.js's imports, and theirs, all the way down: `import … from './x.js'` and `import './x.js'`.
const scripts = new Set(), walk = f => {
  for (const [, , g] of read(`js/${f}`).matchAll(/^\s*import\s(?:[^;]*?\sfrom\s*)?(['"])\.\/([^'"]+)\1/gm)) if (!scripts.has(g)) { scripts.add(g); walk(g); }
};
walk('game.js');
const needed = new Set([...scripts].map(s => `js/${s}`));

const exact = f => { try { return fs.readdirSync(path.join(web, path.dirname(f))).includes(path.basename(f)); } catch { return false; } };
const missing = [...needed].filter(f => !listed.has(f)), extra = [...listed].filter(f => !needed.has(f)), absent = preloaded.filter(f => !exact(f));
if (!missing.length && !extra.length && !absent.length) console.log(`The head names all ${needed.size} scripts game.js imports, and every address it preloads is a file.`);
else {
  if (missing.length) console.log(`Imported but not named (add <link rel="modulepreload"> lines to index.html's head):\n  ${missing.join('\n  ')}`);
  if (extra.length) console.log(`Named but no longer imported (take them out):\n  ${extra.join('\n  ')}`);
  if (absent.length) console.log(`Preloaded, but no file has that exact name:\n  ${absent.join('\n  ')}`);
  process.exitCode = 1;
}
