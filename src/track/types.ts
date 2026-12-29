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

export interface Sample {
  x: number;
  y: number;
  /** Unit tangent, pointing in the racing direction. */
  tx: number;
  ty: number;
  curvature: number;
}

export interface Crossing { x: number; y: number; first: number; second: number }

/** The cheap part of a track: enough for a map in the menu. */
export interface Centreline {
  /** Centreline points spaced `step` pixels apart. Sample 0 is the start line. */
  samples: Sample[];
  step: number;
  length: number;
}

export interface Track extends Centreline {
  level: Level;
  /** Where the track crosses itself at grade. */
  crossings: Crossing[];
  obstacles: Obstacle[];
  gates: number;
  gateLength: number;
  /** Distance to the centreline per pixel, capped at FIELD_REACH. */
  distance: Float32Array;
  /** Nearest sample per pixel, or -1 when out of reach. */
  nearest: Int16Array;
}
