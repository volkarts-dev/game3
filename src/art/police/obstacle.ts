import type { Obstacle } from '../../track/types';
import { disc, type Ctx } from '../canvas';

/** The same obstacles in the same places, with the same size, as things from a police road block. */
export function policeObstacle(g: Ctx, { kind, x, y, r }: Obstacle): void {
  g.globalAlpha = 0.4;
  disc(g, x + 2, y + 3, r, '#05070f');
  g.globalAlpha = 1;
  if (kind === 'tyres') barrel(g, x, y, r);
  else if (kind === 'stone') cone(g, x, y, r);
  else if (kind === 'sprinkler') hydrant(g, x, y, r);
  else donut(g, x, y, r);
}

/** Crash barrel in blue and white, with a warning lamp. */
function barrel(g: Ctx, x: number, y: number, r: number): void {
  disc(g, x, y + 1, r, '#12183a');
  disc(g, x, y, r, '#2458d0');
  disc(g, x, y - 2, r, '#eef2ff');
  disc(g, x, y - 4, r, '#2f6bea');
  disc(g, x, y - 4, r - 2, '#1c47ac');
  disc(g, x, y - 4, 3, '#ffb52e');
  disc(g, x - 1, y - 5, 1, '#fff2b8');
}

function cone(g: Ctx, x: number, y: number, r: number): void {
  const base = r - 1;
  g.fillStyle = '#8a3412'; g.fillRect(x - base, y - base + 2, base * 2 + 1, base * 2);
  g.fillStyle = '#e8641e'; g.fillRect(x - base, y - base, base * 2 + 1, base * 2);
  disc(g, x, y - 1, r - 2, '#a8400f');
  disc(g, x, y - 1, r - 2.6, '#f6f7ff');
  disc(g, x, y - 1, r - 4, '#ff8a3c');
  disc(g, x, y - 1, 1, '#4a1a08');
}

/** Sprays water, like the garden sprinkler it stands in for. */
function hydrant(g: Ctx, x: number, y: number, r: number): void {
  g.fillStyle = '#8d1a26'; g.fillRect(x - r, y - 2, r * 2 + 1, 5);
  g.fillStyle = '#c9d0dc'; g.fillRect(x - r, y - 2, 2, 4); g.fillRect(x + r - 1, y - 2, 2, 4);
  disc(g, x, y, r - 1, '#8d1a26');
  disc(g, x, y - 2, r - 2, '#e23a3c');
  disc(g, x, y - 3, r - 4, '#ff7a6c');
  disc(g, x, y - 3, 1, '#ffe08a');
}

function donut(g: Ctx, x: number, y: number, r: number): void {
  disc(g, x, y + 1, r, '#a8642c');
  disc(g, x, y, r, '#dc9a52');
  disc(g, x, y - 1, r - 1, '#ff8fc0');
  disc(g, x - 1, y - 2, r - 3, '#ffa9d0');
  disc(g, x, y - 1, 3, '#a8642c');
  disc(g, x, y, 2, '#3a3f52');
  const sprinkles = ['#ffffff', '#4aa0ff', '#ffe06a', '#ff4a42'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    g.fillStyle = sprinkles[i % 4];
    g.fillRect(Math.round(x + Math.cos(a) * (r - 3)), Math.round(y - 1 + Math.sin(a) * (r - 3)), i % 2 ? 2 : 1, i % 2 ? 1 : 2);
  }
}
