import { isPad } from '../input/gamepad';
import type { MenuInput } from '../input/input';
import { MAP_COLUMNS } from '../ui/track-picker';

export type TrackChoice = { type: 'back' } | { type: 'race' } | { type: 'move'; by: number } | null;

/** What the players do on the track picker. Only devices that joined count. */
export function readTrackChoice(m: MenuInput, players: string[]): TrackChoice {
  const joined = (list: string[]) => list.filter((d) => players.includes(d));
  const keys = (list: string[]) => list.filter((d) => !isPad(d)).length;
  const accelerate = joined(m.accelerate);
  const brake = joined(m.brake);
  if (m.back || brake.some(isPad)) return { type: 'back' };
  if (m.start || accelerate.some(isPad)) return { type: 'race' };
  // On keys, accelerate and brake are up and down. On a pad they are the A and B buttons.
  const by = joined(m.right).length - joined(m.left).length + MAP_COLUMNS * (keys(brake) - keys(accelerate));
  return by === 0 ? null : { type: 'move', by };
}
