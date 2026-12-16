// Compares the ADX decoder with ffmpeg. Usage: node adx.mjs <file.adx>...
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { decodeADX } from '../js/adx.js';
for (const file of process.argv.slice(2)) {
  const raw = fs.readFileSync(file), t = performance.now(), s = decodeADX(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), ms = performance.now() - t;
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-'], { maxBuffer: 1 << 30 }), ref = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length & ~1)));
  const n = s.channels.length, len = Math.min(s.channels[0].length, ref.length / n); let worst = 0;
  for (let i = 0; i < len; i++) for (let c = 0; c < n; c++) worst = Math.max(worst, Math.abs(s.channels[c][i] * 32768 - ref[i * n + c]));
  console.log(file.split('/').pop(), `${s.rate} Hz x${n}`, `${(s.channels[0].length / s.rate).toFixed(1)} s`, `ffmpeg ${(ref.length / n / s.rate).toFixed(1)} s`, `largest difference ${worst}`, `loop ${s.loop?.map(x => (x / s.rate).toFixed(2)) ?? 'none'}`, `${ms.toFixed(0)} ms`);
}
