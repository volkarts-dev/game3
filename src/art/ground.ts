import { WORLD_H, WORLD_W } from '../core/world';
import { random } from '../core/random';
import type { Track } from '../track/types';
import { canvas } from './canvas';
import { bayer } from './dither';
import { fence, garden } from './garden';
import { inJunction } from './junction';
import { directionArrows, startLine } from './markings';
import { smoothNoise } from './noise';
import { obstacle } from './obstacle';
import type { RGB } from './palette';

const GRASS: RGB[] = [[62, 122, 56], [74, 138, 60], [88, 154, 66], [106, 170, 74]];
const DIRT: RGB[] = [[122, 88, 58], [142, 104, 68]];
const ASPHALT: RGB[] = [[66, 68, 80], [72, 74, 87], [79, 81, 95]];
const LINE: RGB = [226, 226, 214];
const RED: RGB = [214, 62, 58];

export function paintTrack(track: Track): HTMLCanvasElement {
  const [image, g] = canvas(WORLD_W, WORLD_H);
  const rand = random(track.level.seed);
  const patches = smoothNoise(rand, 34);
  const wobble = smoothNoise(rand, 7);
  const hw = track.level.halfWidth;
  const pixels = g.createImageData(WORLD_W, WORLD_H);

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
        if (d < hw - 3 && inJunction(track, x, y) && ((x + y) % 14 < 1 || (((x - y) % 14) + 14) % 14 < 1)) c = [206, 168, 60];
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
  for (const o of track.obstacles) obstacle(g, o);
  return image;
}
