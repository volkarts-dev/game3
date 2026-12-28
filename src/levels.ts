export interface Obstacle {
  kind: 'tyres' | 'stone' | 'can' | 'sprinkler';
  x: number;
  y: number;
  r: number;
}

export interface Level {
  name: string;
  /** Half the width of the asphalt, in pixels. */
  halfWidth: number;
  /** Closed centreline, in driving order. The start line is at `start`. */
  points: [number, number][];
  /** Index into `points` where the start line sits. Needs a straight behind it. */
  start: number;
  /** Hand-placed obstacles. Left out, the garden is filled from `seed`. Crossing corners always get tyres. */
  obstacles?: Obstacle[];
  seed: number;
}

const CX = 320;
const CY = 193;
const at = (x: number, y: number): [number, number] => [CX + x, CY + y];
const obstacle = (kind: Obstacle['kind'], x: number, y: number, r: number): Obstacle => ({
  kind, x: CX + x, y: CY + y, r,
});

export const FIGURE_EIGHT: Level = {
  name: 'BACKYARD 8',
  halfWidth: 27,
  points: [
    at(0, 0), at(88, -74), at(150, -114), at(215, -114), at(268, -70), at(280, 0),
    at(268, 70), at(215, 114), at(150, 114), at(88, 74),
    at(0, 0), at(-88, -74), at(-150, -114), at(-215, -114), at(-268, -70), at(-280, 0),
    at(-268, 70), at(-215, 114), at(-150, 114), at(-88, 74),
  ],
  start: 3,
  seed: 8,
  obstacles: [
    obstacle('sprinkler', -178, 0, 7),
    obstacle('stone', -128, 26, 8), obstacle('stone', -222, -34, 6),
    obstacle('can', 182, 42, 8), obstacle('stone', 224, -30, 6),
    obstacle('stone', 60, -128, 7), obstacle('stone', -66, 130, 8),
  ],
};

const shape = (...points: [number, number][]) => points.map(([x, y]) => at(x, y));

export const LEVELS: Level[] = [
  FIGURE_EIGHT,
  {
    name: 'SPEEDWAY',
    halfWidth: 32,
    seed: 21,
    start: 1,
    points: shape(
      [-100, -112], [100, -112], [215, -95], [270, 0], [215, 95],
      [100, 112], [-100, 112], [-215, 95], [-270, 0], [-215, -95],
    ),
  },
  {
    name: 'KIDNEY BEAN',
    halfWidth: 27,
    seed: 33,
    start: 8,
    points: shape(
      [-205, -115], [-95, -70], [0, -30], [95, -70], [205, -115], [275, -40],
      [240, 70], [130, 115], [0, 118], [-130, 115], [-240, 70], [-275, -40],
    ),
  },
  {
    name: 'BOOMERANG',
    halfWidth: 27,
    seed: 47,
    start: 11,
    points: shape(
      [-270, 40], [-268, -65], [-205, -118], [-140, -70], [-95, 0], [0, 20], [130, 8],
      [230, 10], [278, 62], [225, 114], [110, 118], [0, 118], [-130, 118], [-230, 105],
    ),
  },
  {
    name: 'LOOP THE LOOP',
    halfWidth: 24,
    seed: 52,
    start: 1,
    points: shape(
      [-130, -118], [0, -120], [130, -118], [230, -105], [278, -20], [250, 80], [160, 118], [75, 110],
      [0, 72], [-50, 30], [-62, -12], [-40, -42], [0, -52], [40, -42], [62, -12], [50, 30],
      [0, 72], [-75, 110], [-160, 118], [-250, 80], [-278, -20], [-230, -105],
    ),
  },
  {
    name: 'CHAIN',
    halfWidth: 23,
    seed: 64,
    start: 8,
    points: shape(
      [-95, 0], [-45, 75], [0, 108], [45, 75],
      [95, 0], [145, -78], [205, -115], [268, -70], [278, 35], [258, 85], [205, 115], [145, 78],
      [95, 0], [45, -75], [0, -108], [-45, -75],
      [-95, 0], [-145, 78], [-205, 115], [-262, 75], [-280, 0], [-262, -75], [-205, -115], [-145, -78],
    ),
  },
  {
    name: 'SNAKE',
    halfWidth: 25,
    seed: 71,
    start: 18,
    points: shape(
      [-273, -5], [-273, -70], [-218, -120], [-164, -70], [-164, 0], [-109, 48], [-55, 0], [-55, -70],
      [0, -120], [55, -70], [55, 0], [109, 48], [164, 0], [164, -70], [218, -120], [273, -70],
      [273, 60], [225, 118], [-20, 118], [-225, 118], [-273, 60],
    ),
  },
  {
    name: 'GARDEN PRIX',
    halfWidth: 23,
    seed: 86,
    start: 1,
    points: shape(
      [-120, -118], [20, -120], [150, -118], [240, -110], [278, -68], [240, -32], [140, -36], [40, -40],
      [-18, 0], [40, 42], [140, 38], [230, 40], [276, 78], [235, 116], [140, 120], [0, 120],
      [-75, 112], [-112, 60], [-118, 0], [-155, -42], [-195, 0], [-202, 60], [-240, 102],
      [-278, 50], [-280, -40], [-235, -105],
    ),
  },
];
