// Decodes the game's CRI ADX sound files to samples. No browser APIs, so it also runs in Node for tests.
export function decodeADX(buffer) {
  const d = new DataView(buffer), b = new Uint8Array(buffer);
  if (d.getUint16(0) !== 0x8000 || b[4] !== 3 || b[5] !== 18 || b[6] !== 4) throw new Error('Not a standard ADX sound');
  const channels = b[7], rate = d.getUint32(8), total = d.getUint32(12), version = b[18];
  // Filter weights come from the high-pass cutoff stored in the header.
  const z = Math.cos(2 * Math.PI * d.getUint16(16) / rate), p = Math.SQRT2 - z, q = Math.SQRT2 - 1, c = (p - Math.sqrt((p + q) * (p - q))) / q;
  const c1 = Math.round(c * 8192), c2 = Math.round(-c * c * 4096);
  const out = Array.from({ length: channels }, () => new Float32Array(total)), s1 = new Int32Array(channels), s2 = new Int32Array(channels);
  let at = d.getUint16(2) + 4;
  for (let start = 0; start < total; start += 32) for (let ch = 0; ch < channels; ch++, at += 18) {
    if (at + 18 > b.length) return finish();
    const scale = d.getUint16(at); if (scale & 0x8000) return finish();
    const to = out[ch]; let a = s1[ch], o = s2[ch];
    for (let i = 0; i < 32; i++) {
      const byte = b[at + 2 + (i >> 1)], nibble = i & 1 ? byte << 28 >> 28 : byte << 24 >> 28;
      let v = nibble * scale + ((c1 * a + c2 * o) >> 12); v = v > 32767 ? 32767 : v < -32768 ? -32768 : v;
      o = a; a = v; if (start + i < total) to[start + i] = v / 32768;
    }
    s1[ch] = a; s2[ch] = o;
  }
  return finish();
  function finish() {
    const at = version === 3 ? 0x18 : version === 4 ? 0x24 : 0, looped = at && at + 16 <= d.getUint16(2) && d.getUint32(at) === 1;
    return { rate, channels: out, loop: looped ? [d.getUint32(at + 4), Math.min(d.getUint32(at + 12), total)] : null };
  }
}
