import { GLYPH_H, GLYPH_W, GLYPHS } from './font';
import type { Obstacle } from './levels';
import { BOUNDS, WORLD_H, WORLD_W, type Track } from './track';

/** All art is drawn in code, so there are no image files to load. */

export type RGB = [number, number, number];

export const PLAYER_COLORS: { main: RGB; dark: RGB; light: RGB; name: string }[] = [
  { name: 'RED', main: [232, 67, 63], dark: [150, 34, 50], light: [255, 138, 112] },
  { name: 'BLUE', main: [58, 134, 240], dark: [34, 72, 160], light: [130, 196, 255] },
  { name: 'YELLOW', main: [250, 196, 50], dark: [190, 116, 30], light: [255, 236, 140] },
  { name: 'PURPLE', main: [182, 92, 226], dark: [104, 46, 150], light: [226, 164, 255] },
];

export interface Sprite { x: number; y: number; w: number; h: number }

export const CART_LAYERS = 7;
const ATLAS = 256;

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

const TYRE = '#1b1c22';
const TYRE_LIT = '#34363f';
const CHASSIS = '#3a3d48';
const GLASS = '#20344f';
const GLASS_LIT = '#5f86b0';

/** One horizontal slice of a cart, nose to the right, in a 22x14 cell. Slice 0 is on the ground. */
function cartLayer(g: Ctx, x: number, y: number, layer: number, player: number): void {
  const c = PLAYER_COLORS[player];
  const r = (color: string, px: number, py: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x + px, y + py, w, h);
  };
  const wheels = (color: string) => {
    for (const wx of [3, 14]) for (const wy of [0, 11]) r(color, wx, wy, 5, 3);
  };
  switch (layer) {
    case 0: wheels(TYRE); r(TYRE, 2, 4, 18, 6); break;
    case 1: wheels(TYRE); r(CHASSIS, 1, 3, 20, 8); break;
    case 2: wheels(TYRE_LIT); r(css(c.dark), 1, 3, 20, 8); r('#d9dde6', 20, 4, 1, 6); break;
    case 3:
      r(css(c.main), 2, 2, 18, 10);
      r('#fff6c8', 19, 3, 1, 2); r('#fff6c8', 19, 9, 1, 2);
      r('#ff5a4a', 2, 3, 1, 2); r('#ff5a4a', 2, 9, 1, 2);
      break;
    case 4:
      r(css(c.main), 3, 3, 16, 8); r(css(c.light), 14, 3, 5, 1);
      r('#ffffff', 3, 6, 16, 2);
      break;
    case 5:
      r(GLASS, 6, 3, 8, 8); r(GLASS_LIT, 13, 4, 1, 6);
      r(css(c.dark), 1, 2, 2, 10);
      break;
    case 6:
      r(css(c.main), 7, 4, 5, 6); r(css(c.light), 7, 4, 5, 1); r('#ffffff', 7, 6, 5, 2);
      r(css(c.light), 0, 1, 3, 12);
      break;
  }
}

export interface Atlas { image: HTMLCanvasElement; sprites: Map<string, Sprite> }

export function buildAtlas(): Atlas {
  const [image, g] = canvas(ATLAS, ATLAS);
  const sprites = new Map<string, Sprite>();
  let cx = 1;
  let cy = 1;
  let rowH = 0;
  const add = (name: string, w: number, h: number, paint: (x: number, y: number) => void) => {
    if (cx + w + 1 > ATLAS) {
      cx = 1;
      cy += rowH + 1;
      rowH = 0;
    }
    sprites.set(name, { x: cx, y: cy, w, h });
    paint(cx, cy);
    cx += w + 1;
    rowH = Math.max(rowH, h);
  };

  // Sampled in the middle, so a solid quad never bleeds into a neighbour.
  add('white', 4, 4, (x, y) => { g.fillStyle = '#fff'; g.fillRect(x, y, 4, 4); });
  for (const [ch, cols] of GLYPHS) {
    add(`glyph:${ch}`, GLYPH_W, GLYPH_H, (x, y) => {
      g.fillStyle = '#fff';
      cols.forEach((bits, i) => {
        for (let j = 0; j < 8; j++) if (bits & (1 << j)) g.fillRect(x + i, y + j, 1, 1);
      });
    });
  }
  for (let p = 0; p < PLAYER_COLORS.length; p++) {
    for (let l = 0; l < CART_LAYERS; l++) add(`cart:${p}:${l}`, 22, 14, (x, y) => cartLayer(g, x, y, l, p));
  }
  add('shadow', 22, 14, (x, y) => { g.fillStyle = '#fff'; g.fillRect(x + 1, y, 20, 14); g.fillRect(x, y + 1, 22, 12); });
  add('chevron', 9, 13, (x, y) => {
    g.fillStyle = '#fff';
    for (let j = 0; j < 13; j++) g.fillRect(x + (j < 7 ? j : 12 - j) - (j === 6 ? 1 : 0), y + j, 4, 1);
  });
  for (const [name, r] of [['puff', 3], ['drop', 1]] as const) {
    add(name, r * 2 + 1, r * 2 + 1, (x, y) => {
      g.fillStyle = '#fff';
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j <= r * r + 1) g.fillRect(x + r + i, y + r + j, 1, 1);
      }
    });
  }
  return { image, sprites };
}

/** Small repeatable random generator, so the garden looks the same on every load. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const GRASS: RGB[] = [[62, 122, 56], [74, 138, 60], [88, 154, 66], [106, 170, 74]];
const DIRT: RGB[] = [[122, 88, 58], [142, 104, 68]];
const ASPHALT: RGB[] = [[66, 68, 80], [72, 74, 87], [79, 81, 95]];
const LINE: RGB = [226, 226, 214];
const RED: RGB = [214, 62, 58];

function smoothNoise(rand: () => number, cell: number): (x: number, y: number) => number {
  const w = Math.ceil(WORLD_W / cell) + 2;
  const h = Math.ceil(WORLD_H / cell) + 2;
  const grid = Array.from({ length: w * h }, rand);
  return (x, y) => {
    const gx = x / cell;
    const gy = y / cell;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const s = (t: number) => t * t * (3 - 2 * t);
    const fx = s(gx - ix);
    const fy = s(gy - iy);
    const v = (a: number, b: number) => grid[b * w + a];
    return (v(ix, iy) * (1 - fx) + v(ix + 1, iy) * fx) * (1 - fy)
      + (v(ix, iy + 1) * (1 - fx) + v(ix + 1, iy + 1) * fx) * fy;
  };
}

export function paintTrack(track: Track): HTMLCanvasElement {
  const [image, g] = canvas(WORLD_W, WORLD_H);
  const rand = random(8);
  const patches = smoothNoise(rand, 34);
  const wobble = smoothNoise(rand, 7);
  const hw = track.level.halfWidth;
  const n = track.samples.length;
  const pixels = g.createImageData(WORLD_W, WORLD_H);

  const inJunction = (x: number, y: number) => track.level.crossings.some(([cx, cy]) => {
    let first = -1;
    if (Math.hypot(x - cx, y - cy) > hw * 1.6) return false;
    for (let i = 0; i < n; i++) {
      const p = track.samples[i];
      if (Math.hypot(p.x - x, p.y - y) > hw - 3) continue;
      if (first >= 0 && Math.min(i - first, n - i + first) > n / 4) return true;
      if (first < 0) first = i;
    }
    return false;
  });

  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const k = y * WORLD_W + x;
      const d = track.distance[k];
      const b = bayer(x, y);
      let c: RGB;
      if (d < hw) {
        // Rubbered-in racing line in the middle, clean asphalt outside.
        const tone = 0.5 + (d / hw) * 0.9 + (wobble(x, y) - 0.5) * 0.8;
        c = ASPHALT[Math.min(2, Math.max(0, Math.floor(tone + b)))];
        if (rand() < 0.012) c = [94, 96, 110];
        if (d > hw - 3 && d < hw - 1.6) c = LINE;
        if (d < hw - 3 && inJunction(x, y) && ((x + y) % 14 < 1 || (((x - y) % 14) + 14) % 14 < 1)) c = [206, 168, 60];
      } else if (d < hw + 4) {
        const i = track.nearest[k];
        const curved = Math.abs(track.samples[i].curvature) > 0.004;
        const lit = d < hw + 2.6;
        if (curved) c = Math.floor(i / 5) % 2 ? (lit ? RED : [160, 40, 48]) : (lit ? LINE : [176, 176, 170]);
        else c = lit ? DIRT[1] : DIRT[0];
      } else {
        const edge = d - hw - 4 - wobble(x, y) * 7;
        const mown = Math.floor((x + y * 0.5) / 24) % 2 ? 0.35 : 0;
        const tone = patches(x, y) * 2.2 + mown + (wobble(x, y) - 0.5) * 0.7;
        c = edge < b * 4 - 2 ? DIRT[edge < -2 ? 1 : 0] : GRASS[Math.min(3, Math.max(0, Math.floor(tone + b)))];
      }
      pixels.data.set([c[0], c[1], c[2], 255], k * 4);
    }
  }
  g.putImageData(pixels, 0, 0);

  startLine(g, track);
  directionArrows(g, track);
  garden(g, track, rand);
  fence(g);
  for (const o of track.level.obstacles) obstacle(g, o);
  return image;
}

function startLine(g: Ctx, track: Track): void {
  const p = track.samples[0];
  const hw = track.level.halfWidth;
  for (let y = Math.floor(p.y - hw); y < p.y + hw; y++) {
    for (let x = Math.floor(p.x - hw); x < p.x + hw; x++) {
      const along = (x + 0.5 - p.x) * p.tx + (y + 0.5 - p.y) * p.ty;
      const across = -(x + 0.5 - p.x) * p.ty + (y + 0.5 - p.y) * p.tx;
      if (Math.abs(along) > 4 || Math.abs(across) > hw - 3) continue;
      g.fillStyle = (Math.floor(along / 4) + Math.floor(across / 4)) & 1 ? '#f4f4ea' : '#17181d';
      g.fillRect(x, y, 1, 1);
    }
  }
}

/** Worn painted chevrons that show the racing direction even when nobody is lost. */
function directionArrows(g: Ctx, track: Track): void {
  const n = track.samples.length;
  const every = Math.round(108 / track.step);
  for (let i = Math.round(every / 2); i < n - 40 / track.step; i += every) {
    const p = track.samples[i];
    if (track.level.crossings.some(([cx, cy]) => Math.hypot(p.x - cx, p.y - cy) < 34)) continue;
    for (let y = Math.floor(p.y - 12); y < p.y + 12; y++) {
      for (let x = Math.floor(p.x - 12); x < p.x + 12; x++) {
        const along = (x + 0.5 - p.x) * p.tx + (y + 0.5 - p.y) * p.ty;
        const across = Math.abs(-(x + 0.5 - p.x) * p.ty + (y + 0.5 - p.y) * p.tx);
        const v = along + across;
        if (across < 9 && v > 0 && v < 5) {
          g.fillStyle = bayer(x, y) < 0.85 ? '#aeb0b6' : '#83858f';
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

function garden(g: Ctx, track: Track, rand: () => number): void {
  const free = (x: number, y: number, r: number) => track.distance[Math.floor(y) * WORLD_W + Math.floor(x)] > track.level.halfWidth + 11 + r;
  const dot = (color: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(10 + rand() * (WORLD_W - 20));
    const y = Math.floor(38 + rand() * (WORLD_H - 48));
    if (!free(x, y, 0)) continue;
    const kind = rand();
    if (kind < 0.8) {
      dot('#7fbf58', x, y - 2, 1, 2);
      dot('#3c7a3a', x + 1, y - 1, 1, 2);
    } else {
      // Daisies are nearly cart sized: this is a toy race on a real lawn.
      const [petal, eye] = kind < 0.92 ? ['#f6f3e6', '#f2b93b'] : kind < 0.97 ? ['#f7a3c0', '#fff0c0'] : ['#8fb4ff', '#fff0c0'];
      dot('#2f6232', x, y + 1, 5, 5);
      dot(petal, x + 1, y - 1, 3, 5);
      dot(petal, x, y, 5, 3);
      dot(eye, x + 1, y, 3, 3);
    }
  }
}

function fence(g: Ctx): void {
  const { x0, y0, x1, y1 } = BOUNDS;
  const plank = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = '#a8754a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#c8935f'; g.fillRect(x, y, w, 2);
    g.fillStyle = '#6e4730'; g.fillRect(x, y + h - 1, w, 1);
  };
  g.fillStyle = 'rgba(20,40,20,.35)';
  g.fillRect(x0, y0, x1 - x0, 3);
  g.fillRect(x0, y0, 2, y1 - y0);
  for (let x = 0; x < WORLD_W; x += 40) {
    plank(x, y0 - 6, 39, 6);
    plank(x, y1, 39, 6);
  }
  for (let y = y0; y < y1; y += 40) {
    for (const x of [0, x1]) {
      g.fillStyle = '#a8754a'; g.fillRect(x, y, 6, Math.min(39, y1 - y));
      g.fillStyle = '#c8935f'; g.fillRect(x, y, 2, Math.min(39, y1 - y));
    }
  }
}

function disc(g: Ctx, cx: number, cy: number, r: number, color: string): void {
  g.fillStyle = color;
  for (let y = Math.floor(-r); y <= r; y++) {
    for (let x = Math.floor(-r); x <= r; x++) if (x * x + y * y <= r * r) g.fillRect(cx + x, cy + y, 1, 1);
  }
}

function obstacle(g: Ctx, { kind, x, y, r }: Obstacle): void {
  g.globalAlpha = 0.35;
  disc(g, x + 2, y + 3, r, '#10200f');
  g.globalAlpha = 1;
  if (kind === 'tyres') {
    for (const [oy, wall, ring] of [[1, '#b9b9b4', '#17181d'], [-3, '#e8433f', '#26272f']] as const) {
      disc(g, x, y + oy, r, ring);
      g.fillStyle = wall;
      for (const [px, py] of [[-r + 1, -1], [r - 2, -1], [-1, -r + 1], [-1, r - 2]]) g.fillRect(x + px, y + oy + py, 2, 2);
    }
    disc(g, x, y - 3, r * 0.45, '#0d0e12');
  } else if (kind === 'stone') {
    disc(g, x, y, r, '#5d6470');
    disc(g, x, y - 1, r - 1, '#7f8794');
    disc(g, x - 2, y - 3, r * 0.5, '#a6aebb');
  } else if (kind === 'sprinkler') {
    disc(g, x, y, r, '#2c6b78');
    disc(g, x, y - 1, r - 1, '#46a5b0');
    disc(g, x, y - 2, 3, '#f0c040');
  } else {
    // Soda can seen from above.
    disc(g, x, y, r, '#7d8492');
    disc(g, x, y - 1, r, '#c9d0dc');
    disc(g, x, y - 1, r - 2, '#9aa2b1');
    g.fillStyle = '#e4e9f2'; g.fillRect(x - 1, y - 4, 3, 5);
    g.fillStyle = '#2a2d36'; g.fillRect(x - 2, y + 1, 5, 3);
  }
}
