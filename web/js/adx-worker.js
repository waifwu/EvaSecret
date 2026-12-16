// Decodes sounds off the main thread so a new song never makes the picture stutter.
import { decodeADX } from './adx.js';
onmessage = ({ data: { id, buffer } }) => {
  try { const sound = decodeADX(buffer); postMessage({ id, sound }, sound.channels.map(c => c.buffer)); }
  catch (e) { postMessage({ id, error: e.message }); }
};
