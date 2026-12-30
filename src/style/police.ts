import { policeCartLayer } from '../art/police/cart';
import { barriers, cityBlock, paving } from '../art/police/city';
import { policeObstacle } from '../art/police/obstacle';
import type { Style } from './types';

export const POLICE: Style = {
  title: 'POLICE RC',
  background: [8, 11, 24],
  ui: {
    ink: [9, 13, 30],
    panel: [22, 34, 72],
    paper: [240, 244, 255],
    dim: [142, 160, 200],
    alert: [255, 60, 52],
    gold: [255, 212, 92],
    selected: [36, 78, 176],
    title: [240, 244, 255],
    titleEdge: [30, 74, 196],
  },
  trackNames: {
    'BACKYARD 8': 'PRECINCT 8',
    SPEEDWAY: 'HIGHWAY PATROL',
    CHAIN: 'HANDCUFFS',
    'GARDEN PRIX': 'CITY PRIX',
  },
  ground: {
    asphalt: [[42, 45, 58], [48, 51, 65], [55, 58, 73]],
    fleck: [70, 74, 92],
    line: [230, 234, 244],
    crossing: [232, 190, 58],
    kerbs: [
      { lit: [232, 236, 246], shade: [168, 176, 198] },
      { lit: [40, 92, 214], shade: [26, 60, 150] },
    ],
    edge: { lit: [158, 164, 182], shade: [84, 90, 108] },
    offTrack: paving,
    decorate: cityBlock,
    border: barriers,
    obstacle: policeObstacle,
    mark: [48, 50, 60],
    dust: [186, 190, 204],
  },
  cartLayer: policeCartLayer,
  police: true,
};
