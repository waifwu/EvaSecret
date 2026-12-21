// Runs the game's compiled script (.G2). No browser APIs, so it also runs in Node for tests.
const sjis = new TextDecoder('shift_jis');
const bin = v => a => { const r = v(a[0], a[1]) | 0; return r; };
const BINARY = {
  0x83: bin((a, b) => a + b), 0x84: bin((a, b) => a - b), 0x85: bin(Math.imul), 0x86: bin((a, b) => (b ? a / b : 0)),
  0x87: bin((a, b) => (b ? a % b : 0)), 0x88: bin((a, b) => a | b), 0x89: bin((a, b) => a & b), 0x8b: bin((a, b) => a ^ b),
  0x8d: bin((a, b) => a > b), 0x8e: bin((a, b) => a < b), 0x8f: bin((a, b) => a >> b), 0x90: bin((a, b) => a << b),
  0x91: bin((a, b) => a || b ? 1 : 0), 0x92: bin((a, b) => (a && b ? 1 : 0)), 0x93: bin((a, b) => a === b), 0x94: bin((a, b) => a !== b),
  0x95: bin((a, b) => a >= b), 0x96: bin((a, b) => a <= b),
};
const ASSIGN = { 0x9a: null, 0x9b: 0x85, 0x9c: 0x86, 0x9d: 0x87, 0x9e: 0x83, 0x9f: 0x84, 0xa0: 0x90, 0xa1: 0x8f, 0xa2: 0x89, 0xa3: 0x88, 0xa4: 0x8b };
const VAR = { 0x40: [0, 'int'], 0x41: [0, 'flag'], 0x42: [0, 'string'], 0x44: [1, 'int'], 0x45: [1, 'flag'], 0x46: [1, 'string'], 0x51: [2, 'int'], 0x52: [2, 'flag'], 0x53: [2, 'string'] };
export const RESULT = -1;  // script variable that commands leave their answer in
export const CHOICE = -2;  // script variable that menus leave their answer in

const RANDOM = -10001;     // @RAND: a new number from 0 to 2^31-1 at every read

export class Script {
  constructor(buffer) {
    this.bytes = new Uint8Array(buffer); this.view = new DataView(buffer); let p = 8;
    const i32 = () => { const v = this.view.getInt32(p, true); p += 4; return v; };
    if (String.fromCharCode(...this.bytes.subarray(0, 8)) !== 'G2CD0460') throw new Error('Not a G2 script');
    while (this.bytes[p++] !== 0x1b); i32();
    this.labels = new Map(); this.names = new Map();
    for (let n = i32(); n--;) { const at = i32(), s = this.str(p); p = s.end; this.labels.set(s.text, at); this.names.set(at, s.text); }
    for (let n = i32(); n--;) i32();
    while (this.bytes[p++] !== 0x1b);
    this.base = p;
  }
  str(p) {
    const n = this.view.getInt32(p, true), out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = this.bytes[p + 4 + i] - n - i;
    return { text: sjis.decode(out), end: p + 4 + n };
  }
}

export class Vars {
  // `table` is web/data/vars.json: every named variable with its start value, plus the constant tables.
  constructor(table) {
    this.table = table; this.names = new Map(table.vars.map(v => [v.name, v])); this.v = {};
    for (const v of table.vars) if (v.init !== undefined) this.write(v.scope, v.type, v.at, v.type === 'string' ? v.init : Number(v.init));
    for (const c of table.consts) {
      while (c.values.length < c.size) c.values.push(c.type === 'string' ? '' : 0); // the compiled script leaves out the zeros at the end of a table
      c.values.forEach((x, i) => this.write(2, c.type, c.at + i, x));
    }
  }
  slot(scope, type) { return (this.v[scope + type] ??= new Map()); }
  read(scope, type, n) {
    if (n === RANDOM && scope === 1 && type === 'int') return Math.floor(Math.random() * 0x80000000);
    return this.slot(scope, type).get(n) ?? (type === 'string' ? '' : 0);
  }
  static kept(type, x) { return type === 'string' ? String(x) : type === 'flag' ? (x ? 1 : 0) : x | 0; } // what a variable of this type holds when given x
  write(scope, type, n, x) { this.slot(scope, type).set(n, Vars.kept(type, x)); }
  get(name, i = 0) { const d = this.names.get(name); return this.read(d.scope, d.type, d.at + i); }
  set(name, x, i = 0) { const d = this.names.get(name); this.write(d.scope, d.type, d.at + i, x); }
  dump(scope) { return Object.fromEntries(['int', 'flag', 'string'].map(t => [t, [...this.slot(scope, t)].filter(([n, x]) => n >= 0 && x)])); }
  load(scope, data) { for (const t of ['int', 'flag', 'string']) this.v[scope + t] = new Map(data[t]); }
  table2(name) { return this.table.consts.find(c => c.name === name).values; }
  copy() { return Object.assign(Object.create(Vars.prototype), this, { v: Object.fromEntries(Object.entries(this.v).map(([k, m]) => [k, new Map(m)])) }); }
}

// The string commands, which only change variables. The game and its look ahead (lookahead.js) both run them; answers whether `id` was one.
export function strings(vars, id, raw, a) {
  const put = v => vars.write(raw[0].scope, 'string', raw[0].at, v), result = v => vars.write(0, 'int', RESULT, v);
  switch (id) {
    case 0x1801: put(a[1]); return true;
    case 0x1802: result(a[0] === a[1] ? 0 : 1); return true;
    case 0x1803: result(a[0].length); return true;
    case 0x1804: put(''); return true;
    case 0x1805: put(a[0] + a[1]); return true;
    case 0x1807: { let i = 2; put(String(a[1]).replace(/%(0?)(\d*)([ds])/g, (_, zero, width) => String(a[i++] ?? '').padStart(+width || 0, zero || ' '))); return true; }
  }
  return false;
}

// `host` supplies text(string) and command(id, args); either may return a promise the script waits for. It may also have enter(label),
// told of every call by name. The run ends after `limit` steps.
export class VM {
  constructor(script, vars, host) { Object.assign(this, { script, vars, host, pc: 0, stack: [], calls: [], marks: [], steps: 0, limit: Infinity }); }
  value(x) { return x !== null && typeof x === 'object' ? this.vars.read(x.scope, x.type, x.at) : x; }
  num(x) { const v = this.value(x); return typeof v === 'string' ? parseInt(v, 10) || 0 : v; }
  goto(label) { const at = this.script.labels.get(label); if (at === undefined) throw new Error(`No label ${label}`); this.pc = at; }
  jump(at) { this.pc = at; this.stack.length = 0; this.marks.length = 0; }
  async run() {
    const { bytes, view, base } = this.script; let op, quiet = 0;
    const i32 = () => { const v = view.getInt32(base + this.pc, true); this.pc += 4; return v; };
    const str = () => { const s = this.script.str(base + this.pc); this.pc = s.end - base; return s.text; };
    const S = this.stack, pop = () => { if (!S.length) throw new Error(`Empty stack at ${this.pc.toString(16)}`); return S.pop(); };
    const wait = async r => { if (r && typeof r.then === 'function') { quiet = 0; await r; } else if (++quiet > 20000) { quiet = 0; await new Promise(f => setTimeout(f)); } };
    while (!this.stopped && this.steps < this.limit) {
      this.at = this.pc; op = bytes[base + this.pc++]; this.steps++;
      if (VAR[op]) { const [scope, type] = VAR[op]; S.push({ scope, type, at: i32() }); continue; }
      if (BINARY[op]) { const b = this.num(pop()), a = this.num(pop()); S.push(BINARY[op]([a, b])); continue; }
      if (op in ASSIGN) {
        const x = pop(), ref = pop(); const v = ASSIGN[op] ? BINARY[ASSIGN[op]]([this.num(ref), this.num(x)]) : this.value(x);
        this.vars.write(ref.scope, ref.type, ref.at, v); S.push(this.vars.read(ref.scope, ref.type, ref.at)); continue;
      }
      switch (op) {
        case 0x01: await wait(this.host.text(str())); break;
        case 0x02: S.push(str()); break;
        case 0x0f: str(); break;
        case 0x03: case 0x13: S.push(i32()); break;
        case 0x04: pop(); break;
        case 0x05: { const id = i32(), from = this.marks.pop() ?? S.length, args = S.splice(from); await wait(this.host.command(id, args)); break; }
        case 0x06: this.marks.push(S.length); break;
        case 0x07: this.pc = i32(); break;
        case 0x08: { const to = i32(); if (!this.num(pop())) this.pc = to; break; }
        case 0x09: { const to = i32(); if (this.num(pop())) this.pc = to; break; }
        case 0x0a: { const to = i32(); this.calls.push(this.pc); this.pc = to; break; }
        case 0x0b: case 0x14: case 0x20: case 0x21: case 0x22: i32(); break;
        case 0x0c: { i32(); const skip = i32(); this.pc += skip; break; }
        case 0x0d: { const b = this.num(pop()); S.push(this.num(S[S.length - 1]) === b ? 1 : 0); break; }
        case 0x0e: if (!this.calls.length) { this.stopped = true; break; } this.pc = this.calls.pop(); break;
        case 0x15: this.goto(this.value(pop())); break;
        case 0x16: { const label = this.value(pop()); this.calls.push(this.pc); this.goto(label); this.host.enter?.(label); break; } // how the game calls the scene of a card
        case 0x10: case 0x11: throw new Error('Scripts in other files are only used by the debug menu');
        case 0x82: S.push(-this.num(pop()) | 0); break;
        case 0x8a: S.push(~this.num(pop())); break;
        case 0x8c: S.push(this.num(pop()) ? 0 : 1); break;
        case 0x97: S.push(this.num(pop()) + 1 | 0); break;
        case 0x98: S.push(this.num(pop()) - 1 | 0); break;
        case 0xf0: { const i = this.num(pop()), r = pop(); S.push({ scope: r.scope, type: r.type, at: r.at + i }); break; }
        default: throw new Error(`Unknown opcode ${op.toString(16)} at ${this.at.toString(16)}`);
      }
    }
  }
}
