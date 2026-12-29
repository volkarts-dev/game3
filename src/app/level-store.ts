import { paintTrack } from '../art/ground';
import { buildTrack } from '../track/build';
import { LEVELS } from '../track/levels';
import type { Track } from '../track/types';

export interface LoadedLevel { track: Track; ground: HTMLCanvasElement }

const loaded = new Map<number, LoadedLevel>();

/** Build a level and paint its ground the first time it is needed. */
export function loadLevel(index: number): LoadedLevel {
  let level = loaded.get(index);
  if (!level) {
    const track = buildTrack(LEVELS[index]);
    level = { track, ground: paintTrack(track) };
    loaded.set(index, level);
  }
  return level;
}
