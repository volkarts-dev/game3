import { WORLD_H, WORLD_W } from '../core/world';
import { random } from '../core/random';
import { STYLE } from '../style';
import type { Track } from '../track/types';
import { canvas } from './canvas';
import { bayer } from './dither';
import { inJunction } from './junction';
import { directionArrows, startLine } from './markings';
import { smoothNoise } from './noise';
import type { RGB } from './palette';

export function paintTrack(track: Track, style = STYLE.ground): HTMLCanvasElement {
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
        c = style.asphalt[Math.min(2, Math.max(0, Math.floor(tone + b)))];
        if (rand() < 0.012) c = style.fleck;
        if (d > hw - 3 && d < hw - 1.6) c = style.line;
        if (d < hw - 3 && inJunction(track, x, y) && ((x + y) % 14 < 1 || (((x - y) % 14) + 14) % 14 < 1)) c = style.crossing;
      } else if (d < hw + 4) {
        const i = track.nearest[k];
        const curved = Math.abs(track.samples[i].curvature) > 0.004;
        const lit = d < hw + 2.6;
        const { lit: light, shade } = curved ? style.kerbs[Math.floor(i / 5) % 2] : style.edge;
        c = lit ? light : shade;
      } else {
        const fine = wobble(x, y);
        c = style.offTrack(x, y, d - hw - 4 - fine * 7, patches(x, y), fine, b);
      }
      pixels.data.set([c[0], c[1], c[2], 255], k * 4);
    }
  }
  g.putImageData(pixels, 0, 0);

  startLine(g, track);
  directionArrows(g, track);
  style.decorate(g, track, rand);
  style.border(g);
  for (const o of track.obstacles) style.obstacle(g, o);
  return image;
}
