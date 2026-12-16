// Plays the script without a browser, with scripted answers, and reports what it asked for.
// Usage: node headless.mjs [trace-file] [max-cards]
import fs from 'node:fs';
import { Script, VM, Vars, RESULT, CHOICE } from '../js/vm.js';
const dir = new URL('../data/', import.meta.url), data = n => fs.readFileSync(new URL(n, dir));
const buf = data('SOE.G2'), script = new Script(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), vars = new Vars(JSON.parse(data('vars.json')));
const log = [], req = new Map(), used = new Map(), MAX = +(process.argv[3] ?? 3); let cards = 0, titles = 0, tutorial = false;
const where = at => { let best = null; for (const [a, n] of script.names) if (a <= at && (!best || a > best[0])) best = [a, n]; return best?.[1]; };
const host = {
  text(s) { log.push(`${vm.at.toString(16)} [${where(vm.at)}] TEXT ${s.replace(/\n/g, '/')}`); },
  command(id, raw) {
    const a = raw.map(x => vm.value(x)), h = id.toString(16); used.set(h, (used.get(h) ?? 0) + 1);
    log.push(`${vm.at.toString(16)} [${where(vm.at)}] ${h} ${JSON.stringify(a)}${vm.stack.length ? ` stack ${vm.stack.length}` : ''}`);
    if (id === 0x1801) vars.write(raw[0].scope, 'string', raw[0].at, a[1]);
    else if (id === 0x1804) vars.write(raw[0].scope, 'string', raw[0].at, '');
    else if (id === 0x1805) vars.write(raw[0].scope, 'string', raw[0].at, a[0] + a[1]);
    else if (id === 0x1802) vars.write(0, 'int', RESULT, a[0] === a[1] ? 0 : 1);
    else if (id === 0x1803) vars.write(0, 'int', RESULT, a[0] === '' ? 0 : 1);
    else if (id === 0xe000) {
      const k = a.join(' '); req.set(k, (req.get(k) ?? 0) + 1);
      if (a[0] === 142) { vars.write(0, 'int', CHOICE, 0); if (++titles > 1) vm.stopped = true; }
      if (a[0] === 182) { vars.write(0, 'int', CHOICE, tutorial ? 1 : 0); tutorial = true; }
      if (a[0] === 202 || a[0] === 112) vars.write(0, 'int', CHOICE, 0);
      if (a[0] === 102) {
        const deck = Array.from({ length: 10 }, (_, i) => vars.get('$view_card_deck', i)); log.push(`   deck ${deck} chapter ${vars.get('$chapter')} te ${vars.get('$te')} scc ${vars.get('$scc')} root ${vars.get('$rootNo')}`);
        if (++cards > MAX) { vm.stopped = true; return; } vars.set('$select_card_result', 0); vars.set('$select_card_no', deck.find(x => x > 0) ?? 0); log.push(`   picks ${vars.get('$select_card_no')} = ${vars.table2('cardStrInfo')[vars.get('$select_card_no')]}`);
      }
    } else if (id === 0x1188) { vars.write(0, 'int', CHOICE, 0); if (host.items?.length) { const i = host.items[0]; host.items = []; if (i.jump) vm.jump(i.value); else vars.write(0, 'int', CHOICE, i.value); } }
    else if (id === 0x1186) host.items = [];
    else if (id === 0x118f || id === 0x1187) (host.items ??= []).push({ jump: id === 0x118f, value: a[0], text: a[1] });
  },
};
const vm = new VM(script, vars, host); vm.goto('START');
try { await vm.run(); } catch (e) { log.push('ERROR ' + e.stack); console.log(e.stack); }
fs.writeFileSync(process.argv[2] ?? '/dev/stdout', log.join('\n') + '\n');
console.log('steps', vm.steps, 'cards', cards, 'stopped at', where(vm.at)); console.log('commands', Object.fromEntries(used)); console.log('requests', Object.fromEntries(req));
