import { isPad } from '../input/gamepad';
import type { MenuInput } from '../input/input';
import { MAP_COLUMNS } from '../ui/track-picker';

export type TrackChoice = { type: 'back' } | { type: 'race' } | { type: 'move'; by: number } | null;

/** What the players do on the track picker. Only devices that joined count. */
export function readTrackChoice(m: MenuInput, players: string[]): TrackChoice {
  const joined = (list: string[]) => list.filter((d) => players.includes(d));
  // On a pad, accelerate and brake are the A and B buttons. On keys they are up and down.
  if (m.back || joined(m.brake).some(isPad)) return { type: 'back' };
  if (m.start || joined(m.accelerate).some(isPad)) return { type: 'race' };
  const by = joined(m.right).length - joined(m.left).length + MAP_COLUMNS * (joined(m.down).length - joined(m.up).length);
  return by === 0 ? null : { type: 'move', by };
}
