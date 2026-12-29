import type { Ctx } from './canvas';
import { css, PLAYER_COLORS } from './palette';

export const CART_LAYERS = 7;

const TYRE = '#1b1c22';
const TYRE_LIT = '#34363f';
const CHASSIS = '#3a3d48';
const GLASS = '#20344f';
const GLASS_LIT = '#5f86b0';

/** One horizontal slice of a cart, nose to the right, in a 22x14 cell. Slice 0 is on the ground. */
export function cartLayer(g: Ctx, x: number, y: number, layer: number, player: number): void {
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
