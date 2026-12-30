import { BOUNDS, WORLD_H, WORLD_W } from '../../core/world';
import type { Track } from '../../track/types';
import type { Ctx } from '../canvas';
import { GLYPH_W, GLYPHS, textWidth } from '../font';
import type { RGB } from '../palette';

const SLABS: RGB[] = [[88, 94, 112], [95, 101, 120], [103, 109, 128], [111, 117, 136]];
const JOINT: RGB = [74, 79, 96];
const GUTTER: RGB = [66, 71, 88];
const SLAB = 16;
const PAINT = '#c3cadd';
const BLUE_PAINT = '#4a7ae0';

/** Paving slabs, a little different in tone, with a gutter along the road. */
export function paving(x: number, y: number, out: number, patch: number, wobble: number, dither: number): RGB {
  if (out < dither * 2) return GUTTER;
  const row = Math.floor(y / SLAB);
  // Every other row is moved by half a slab.
  const sx = x + (row % 2) * (SLAB / 2);
  if (y % SLAB === 0 || sx % SLAB === 0) return JOINT;
  const own = ((Math.floor(sx / SLAB) * 7 + row * 13) % 5) / 5;
  const tone = patch * 1.8 + own * 0.9 + (wobble - 0.5) * 0.5;
  return SLABS[Math.min(3, Math.max(0, Math.floor(tone + dither)))];
}

type Room = (x: number, y: number, w: number, h: number) => boolean;

/** Paint on the ground and small things left by a patrol: big pieces first, then whatever still fits. */
export function cityBlock(g: Ctx, track: Track, rand: () => number): void {
  const taken: [number, number, number, number][] = track.obstacles.map(({ x, y, r }) => [x - r, y - r, r * 2, r * 2]);
  const free: Room = (x, y, w, h) => {
    if (x < BOUNDS.x0 + 4 || y < BOUNDS.y0 + 4 || x + w > BOUNDS.x1 - 4 || y + h > BOUNDS.y1 - 4) return false;
    if (taken.some(([tx, ty, tw, th]) => x < tx + tw + 5 && tx < x + w + 5 && y < ty + th + 5 && ty < y + h + 5)) return false;
    for (let py = y; py <= y + h; py += 4) {
      for (let px = x; px <= x + w; px += 4) {
        if (track.distance[Math.floor(py) * WORLD_W + Math.floor(px)] < track.level.halfWidth + 9) return false;
      }
    }
    return true;
  };
  const place = (count: number, tries: number, w: number, h: number, paint: (x: number, y: number) => void) => {
    for (let i = 0; i < tries && count > 0; i++) {
      const x = Math.floor(rand() * (WORLD_W - w));
      const y = Math.floor(BOUNDS.y0 + rand() * (WORLD_H - BOUNDS.y0 - h));
      if (!free(x, y, w, h)) continue;
      taken.push([x, y, w, h]);
      paint(x, y);
      count--;
    }
  };
  place(1, 500, 48, 48, (x, y) => helipad(g, x, y));
  place(2, 500, textWidth('POLICE', 2) + 8, 22, (x, y) => sign(g, x, y));
  place(3, 400, 61, 26, (x, y) => parkingBays(g, x, y));
  place(6, 200, 11, 11, (x, y) => manhole(g, x, y));
  let number = 0;
  place(7, 200, 9, 9, (x, y) => evidence(g, x, y, ++number));
  place(9, 200, 12, 6, (x, y) => drain(g, x, y));
}

function stencil(g: Ctx, text: string, x: number, y: number, scale: number): void {
  [...text].forEach((ch, n) => GLYPHS.get(ch)!.forEach((bits, i) => {
    for (let j = 0; j < 8; j++) {
      if (bits & (1 << j)) g.fillRect(x + (n * (GLYPH_W + 1) + i) * scale, y + j * scale, scale, scale);
    }
  }));
}

function helipad(g: Ctx, x: number, y: number): void {
  for (let j = 0; j < 48; j++) {
    for (let i = 0; i < 48; i++) {
      const d = Math.hypot(i - 23.5, j - 23.5);
      if (d > 24) continue;
      g.fillStyle = d > 22 ? PAINT : d > 20 ? BLUE_PAINT : '#3c4258';
      g.fillRect(x + i, y + j, 1, 1);
    }
  }
  g.fillStyle = PAINT;
  g.fillRect(x + 14, y + 12, 5, 24);
  g.fillRect(x + 29, y + 12, 5, 24);
  g.fillRect(x + 19, y + 22, 10, 4);
}

function sign(g: Ctx, x: number, y: number): void {
  const w = textWidth('POLICE', 2) + 8;
  g.fillStyle = '#2a55b4'; g.fillRect(x, y, w, 22);
  g.fillStyle = PAINT; g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + 20, w - 2, 1);
  stencil(g, 'POLICE', x + 4, y + 4, 2);
}

function parkingBays(g: Ctx, x: number, y: number): void {
  g.fillStyle = '#4a5068'; g.fillRect(x, y, 61, 26);
  g.fillStyle = PAINT;
  g.fillRect(x, y, 61, 1);
  for (let i = 0; i < 4; i++) g.fillRect(x + i * 20, y, 1, 26);
  g.fillStyle = BLUE_PAINT;
  for (let i = 0; i < 3; i++) stencil(g, 'P', x + 6 + i * 20, y + 7, 2);
}

function manhole(g: Ctx, x: number, y: number): void {
  for (let j = 0; j < 11; j++) {
    for (let i = 0; i < 11; i++) {
      const d = Math.hypot(i - 5, j - 5);
      if (d > 5.4) continue;
      g.fillStyle = d > 4.2 ? '#363b4e' : (i + j) % 3 === 0 ? '#474d63' : '#5a6078';
      g.fillRect(x + i, y + j, 1, 1);
    }
  }
}

/** The numbered yellow cards at a crime scene. */
function evidence(g: Ctx, x: number, y: number, number: number): void {
  g.fillStyle = 'rgba(5,7,15,.35)'; g.fillRect(x + 1, y + 2, 9, 9);
  g.fillStyle = '#c98f1c'; g.fillRect(x, y, 9, 10);
  g.fillStyle = '#ffd23e'; g.fillRect(x, y, 9, 9);
  g.fillStyle = '#14161f';
  stencil(g, `${number}`, x + 2, y + 1, 1);
}

function drain(g: Ctx, x: number, y: number): void {
  g.fillStyle = '#3a3f54'; g.fillRect(x, y, 12, 6);
  g.fillStyle = '#1b1e2b';
  for (let i = 1; i < 12; i += 2) g.fillRect(x + i, y + 1, 1, 4);
}

/** Road block boards with slanted stripes in blue and white, and an amber lamp on every joint. */
export function barriers(g: Ctx): void {
  const { x0, y0, x1, y1 } = BOUNDS;
  g.fillStyle = 'rgba(5,7,15,.4)';
  g.fillRect(x0, y0, x1 - x0, 3);
  g.fillRect(x0, y0, 2, y1 - y0);
  const board = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const blue = Math.floor((x + i + y + j) / 8) % 2 === 0;
        const shade = w > h ? j === h - 1 : i === w - 1;
        g.fillStyle = blue ? (shade ? '#1a3f9c' : '#2a62e0') : (shade ? '#a4adc6' : '#eef2ff');
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
  };
  board(0, y0 - 6, WORLD_W, 6);
  board(0, y1, WORLD_W, 6);
  board(0, y0, 6, y1 - y0);
  board(x1, y0, 6, y1 - y0);
  const lamp = (x: number, y: number) => {
    g.fillStyle = '#1a1d2b'; g.fillRect(x, y, 6, 6);
    g.fillStyle = '#ffae28'; g.fillRect(x + 1, y + 1, 4, 4);
    g.fillStyle = '#fff0b0'; g.fillRect(x + 1, y + 1, 2, 2);
  };
  for (let x = 77; x < WORLD_W - 40; x += 80) {
    lamp(x, y0 - 6);
    lamp(x, y1);
  }
  for (let y = y0 + 37; y < y1; y += 80) {
    lamp(0, y);
    lamp(x1, y);
  }
}
