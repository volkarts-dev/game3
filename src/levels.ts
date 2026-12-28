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
  /** Points where the track crosses itself at grade. */
  crossings: [number, number][];
  obstacles: Obstacle[];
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
  crossings: [at(0, 0)],
  obstacles: [
    // Tyre stacks on the crossing corners stop players from turning straight into the other branch.
    obstacle('tyres', 56, 0, 7), obstacle('tyres', -56, 0, 7),
    obstacle('tyres', 0, -50, 7), obstacle('tyres', 0, 50, 7),
    obstacle('sprinkler', -178, 0, 7),
    obstacle('stone', -128, 26, 8), obstacle('stone', -222, -34, 6),
    obstacle('can', 182, 42, 8), obstacle('stone', 224, -30, 6),
    obstacle('stone', 60, -128, 7), obstacle('stone', -66, 130, 8),
  ],
};

export const LEVELS: Level[] = [FIGURE_EIGHT];
