import { mod } from '../core/math';
import { isPad } from '../input/gamepad';
import type { MenuInput } from '../input/input';
import { LEVELS } from '../track/levels';
import { MAP_COLUMNS } from '../ui/track-picker';

export type TrackChoice = { type: 'back' } | { type: 'race' } | { type: 'move'; dx: number; dy: number } | null;

/** What is highlighted on the track picker: a track, or the difficulty bar above the tracks. */
export interface PickerPlace { track: number; onDifficulty: boolean }

/** What the players do on the track picker. Only devices that joined count. */
export function readTrackChoice(m: MenuInput, players: string[]): TrackChoice {
  const joined = (list: string[]) => list.filter((d) => players.includes(d));
  // On a pad, accelerate and brake are the A and B buttons. On keys they are up and down.
  if (m.back || joined(m.brake).some(isPad)) return { type: 'back' };
  if (m.start || joined(m.accelerate).some(isPad)) return { type: 'race' };
  const dx = joined(m.right).length - joined(m.left).length;
  const dy = joined(m.down).length - joined(m.up).length;
  return dx === 0 && dy === 0 ? null : { type: 'move', dx, dy };
}

/** Up and down go round through the difficulty bar and the rows of tracks. */
export function movePlace({ track, onDifficulty }: PickerPlace, dx: number, dy: number): PickerPlace {
  const rows = Math.ceil(LEVELS.length / MAP_COLUMNS);
  const from = onDifficulty ? 0 : 1 + Math.floor(track / MAP_COLUMNS);
  const row = mod(from + dy, rows + 1);
  if (row === 0) return { track, onDifficulty: true };
  return { track: mod((row - 1) * MAP_COLUMNS + (track % MAP_COLUMNS) + dx, LEVELS.length), onDifficulty: false };
}
