import type { Ctx } from '../canvas';
import { css, PLAYER_COLORS } from '../palette';

const TYRE = '#14151b';
const TYRE_LIT = '#2c2e38';
const CHASSIS = '#2a2d38';
const BUMPER = '#9aa3b8';
const DOOR = '#f4f6ff';
const DOOR_SHADE = '#b9c0d4';
const GLASS = '#16263f';
const GLASS_LIT = '#6f9ccc';

/** A patrol car in the player's colour, with white doors and a push bumper. Same size as the garden cart. */
export function policeCartLayer(g: Ctx, x: number, y: number, layer: number, player: number): void {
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
    case 1: wheels(TYRE); r(CHASSIS, 1, 3, 20, 8); r(BUMPER, 21, 4, 1, 6); break;
    case 2:
      wheels(TYRE_LIT); r(css(c.dark), 1, 2, 19, 10); r(DOOR_SHADE, 7, 2, 7, 10);
      r(BUMPER, 20, 4, 2, 6);
      break;
    case 3:
      r(css(c.main), 1, 2, 19, 10); r(DOOR, 7, 2, 7, 10);
      r('#fff6c8', 19, 2, 1, 3); r('#fff6c8', 19, 9, 1, 3);
      r('#ff5a4a', 1, 2, 1, 3); r('#ff5a4a', 1, 9, 1, 3);
      r(BUMPER, 21, 5, 1, 4);
      break;
    case 4:
      r(css(c.main), 1, 2, 18, 10); r(css(c.light), 14, 2, 5, 1); r(css(c.light), 1, 2, 4, 1);
      r(DOOR, 7, 2, 7, 10);
      // Seams of the boot and the bonnet.
      r(css(c.dark), 3, 4, 1, 6); r(css(c.dark), 17, 4, 1, 6);
      break;
    case 5: r(GLASS, 5, 3, 10, 8); r(GLASS_LIT, 14, 4, 1, 6); r(GLASS_LIT, 5, 5, 1, 4); break;
    case 6: r(DOOR, 6, 3, 7, 8); r(DOOR_SHADE, 6, 10, 7, 1); r(css(c.main), 6, 6, 2, 2); break;
  }
}

/** The bar on the roof, on top of the last slice, with one half lit. */
export function roofLights(g: Ctx, x: number, y: number, redLit: boolean): void {
  g.fillStyle = '#10131f';
  g.fillRect(x + 8, y + 2, 4, 10);
  g.fillStyle = redLit ? '#ff4a42' : '#7a1f2c';
  g.fillRect(x + 8, y + 2, 3, 4);
  g.fillStyle = redLit ? '#1c3a94' : '#5aa2ff';
  g.fillRect(x + 8, y + 8, 3, 4);
  g.fillStyle = '#ffffff';
  g.fillRect(x + 9, redLit ? y + 3 : y + 9, 1, 2);
}

const BADGE = [
  '......#......',
  '.....###.....',
  '###.#####.###',
  '#############',
  '######o######',
  '######o######',
  '#####ooo#####',
  '##ooooooooo##',
  '###ooooooo###',
  '####ooooo####',
  '####ooooo####',
  '####oo#oo####',
  '.###o###o###.',
  '.###########.',
  '..#########..',
  '...#######...',
  '.....###.....',
  '......#......',
];
export const BADGE_W = BADGE[0].length + 2;
export const BADGE_H = BADGE.length + 2;

/** A gold shield with a star, inside a dark outline. */
export function badge(g: Ctx, x: number, y: number): void {
  const each = (paint: (px: number, py: number, ch: string) => void) => BADGE.forEach((row, j) => {
    [...row].forEach((ch, i) => { if (ch !== '.') paint(x + 1 + i, y + 1 + j, ch); });
  });
  g.fillStyle = '#5a3a12';
  each((px, py) => g.fillRect(px - 1, py - 1, 3, 3));
  each((px, py, ch) => {
    g.fillStyle = ch === 'o' ? '#1e4ac4' : py < y + 6 ? '#ffe9a0' : '#ffd05a';
    g.fillRect(px, py, 1, 1);
  });
}
