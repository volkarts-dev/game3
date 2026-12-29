import { canvas } from './canvas';
import { cartLayer, CART_LAYERS } from './cart-layers';
import { GLYPH_H, GLYPH_W, GLYPHS } from './font';
import { PLAYER_COLORS } from './palette';

export interface Sprite { x: number; y: number; w: number; h: number }

export interface Atlas { image: HTMLCanvasElement; sprites: Map<string, Sprite> }

const ATLAS = 256;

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
