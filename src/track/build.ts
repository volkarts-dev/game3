import { buildCentreline } from './centreline';
import { findCrossings } from './crossings';
import { buildDistanceField } from './distance-field';
import { cornerTyres, scatter } from './obstacles';
import type { Level, Track } from './types';

/** Close enough together that cutting across the grass between two lanes skips some. */
const GATE_SPACING = 75;

export function buildTrack(level: Level): Track {
  const line = buildCentreline(level);
  const { samples, length } = line;
  const { distance, nearest } = buildDistanceField(samples);
  const crossings = findCrossings(line);
  const gates = Math.round(length / GATE_SPACING);
  const obstacles = [
    ...cornerTyres(crossings, samples, level.halfWidth, distance),
    ...(level.obstacles ?? scatter(level, distance)),
  ];
  return { ...line, level, crossings, obstacles, gates, gateLength: length / gates, distance, nearest };
}
