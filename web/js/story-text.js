// Keep selectable text and the browser's line breaking, but paint the visible
// letters at the same resolution as the scenery, even on high-DPI screens.
import { WIDTH, HEIGHT } from './stage.js';
import { SCALE } from './art.js';
import { onSide } from './phone.js';

export function scaleStory(stage) {
  new ResizeObserver(([entry]) => {
    stage.style.setProperty('--scale', entry.contentRect.width / WIDTH);
  }).observe(stage);
}

// Each paragraph has one text node. Measure its wrapped rows once, so revealing
// another letter or scrolling the log never reflows the sentence.
function rows(el, line) {
  const text = el.textContent, range = new Range(), result = [];
  const side = onSide(), box = el.getBoundingClientRect(), scale = (side ? box.height : box.width) / el.offsetWidth || 1; // on its side, the next row is to the left
  const top = i => {
    range.setStart(el.firstChild, i); range.setEnd(el.firstChild, i + 1);
    const r = range.getBoundingClientRect(); return side ? -r.right : r.top;
  };
  let start = 0;
  for (const part of text.split('\n')) {
    if (start === text.length) break; // A terminal newline ends the row without adding another.
    const end = start + part.length;
    // Most Japanese rows already have explicit breaks. For wrapped text,
    // find the first character on the next row without measuring every glyph.
    while (start < end) {
      const boundary = top(start) + line * scale / 2;
      if (top(end - 1) < boundary) break;
      let lo = start + 1, hi = end - 1;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (top(mid) < boundary) lo = mid + 1; else hi = mid;
      }
      result.push([start, lo]); start = lo;
    }
    result.push([start, end]); start = end + 1;
  }
  return result;
}

export class StoryLayer {
  constructor(root) {
    const canvas = document.createElement('canvas');
    canvas.className = 'story-ink'; canvas.width = WIDTH * SCALE; canvas.height = HEIGHT * SCALE; canvas.ariaHidden = 'true';
    root.classList.add('story-layer'); root.append(canvas);
    this.ctx = canvas.getContext('2d'); this.ctx.scale(SCALE, SCALE);
    this.root = root;
  }
  layout() {
    this.blocks = [...this.root.querySelectorAll('.message:not([hidden]), .choice, .lines')].map(el => {
      const style = getComputedStyle(el), line = parseFloat(style.lineHeight), centered = el.matches('.choice');
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = el.textContent, breaks = centered ? [[0, text.length]] : rows(el, line);
      return { el, font, line, centered, text, breaks, color: style.color, left: parseFloat(style.paddingLeft) };
    });
    this.draw();
  }
  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.textBaseline = 'middle';
    for (const { el, font, line, centered, text, breaks, color, left } of this.blocks) {
      ctx.save();
      ctx.font = font; ctx.fillStyle = color;
      const limit = this.typing === el ? this.visible : text.length;
      const x = centered ? WIDTH / 2 : el.offsetLeft + left;
      const y = el.offsetTop + (centered ? el.offsetHeight : line) / 2 - el.scrollTop;
      if (centered) ctx.textAlign = 'center';
      else {
        ctx.beginPath(); ctx.rect(0, el.offsetTop, WIDTH, el.offsetHeight); ctx.clip();
        ctx.shadowColor = '#000'; ctx.shadowBlur = 1.5 * SCALE; ctx.shadowOffsetY = 0.5 * SCALE; // shadows are measured on the canvas, not in game pixels
        ctx.lineJoin = 'round'; ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      }
      for (const [i, [start, end]] of breaks.entries()) {
        const cy = Math.round(y + line * i);
        if (start >= limit || cy > HEIGHT + line) break;
        if (cy < -line || start === end) continue;
        const run = text.slice(start, Math.min(limit, end));
        if (!centered) ctx.strokeText(run, x, cy);
        ctx.fillText(run, x, cy);
      }
      ctx.restore();
    }
  }
}
