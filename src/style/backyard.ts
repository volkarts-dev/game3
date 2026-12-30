import { cartLayer } from '../art/cart-layers';
import { fence, garden } from '../art/garden';
import { obstacle } from '../art/obstacle';
import type { RGB } from '../art/palette';
import type { Style } from './types';

const GRASS: RGB[] = [[62, 122, 56], [74, 138, 60], [88, 154, 66], [106, 170, 74]];
const DIRT = { lit: [142, 104, 68] as RGB, shade: [122, 88, 58] as RGB };
const LINE: RGB = [226, 226, 214];

export const BACKYARD: Style = {
  title: 'BACKYARD RC',
  background: [20, 24, 15],
  ui: {
    ink: [18, 20, 28],
    panel: [30, 33, 46],
    paper: [244, 242, 228],
    dim: [150, 156, 172],
    alert: [255, 60, 52],
    gold: [255, 210, 74],
    selected: [52, 96, 52],
    title: [255, 210, 74],
    titleEdge: [120, 40, 40],
  },
  trackNames: {},
  ground: {
    asphalt: [[66, 68, 80], [72, 74, 87], [79, 81, 95]],
    fleck: [94, 96, 110],
    line: LINE,
    crossing: [206, 168, 60],
    kerbs: [{ lit: LINE, shade: [176, 176, 170] }, { lit: [214, 62, 58], shade: [160, 40, 48] }],
    edge: DIRT,
    offTrack: (x, y, out, patch, wobble, dither) => {
      if (out < dither * 4 - 2) return out < -2 ? DIRT.lit : DIRT.shade;
      const mown = Math.floor((x + y * 0.5) / 24) % 2 ? 0.35 : 0;
      const tone = patch * 2.2 + mown + (wobble - 0.5) * 0.7;
      return GRASS[Math.min(3, Math.max(0, Math.floor(tone + dither)))];
    },
    decorate: garden,
    border: fence,
    obstacle,
    mark: [92, 72, 44],
    dust: [150, 118, 72],
  },
  cartLayer,
  police: false,
};
