import type { Obstacle } from '../track/types';
import { disc, type Ctx } from './canvas';

export function obstacle(g: Ctx, { kind, x, y, r }: Obstacle): void {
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
