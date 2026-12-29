import type { RaceEvent } from '../race/types';
import type { Sound } from './sound';

/** Lap and warning sounds are for the players; computer drivers race without them. */
export function playRaceEvent(sound: Sound, e: RaceEvent): void {
  if ('racer' in e && e.racer.skill) return;
  switch (e.type) {
    case 'light': sound.beep(392, 0.18); break;
    case 'go': sound.beep(784, 0.45); break;
    case 'kick': sound.kick(); break;
    case 'early': sound.beep(140, 0.16, 0, 0.2); break;
    case 'lap': sound.beep(e.final ? 988 : 659, 0.15); break;
    case 'wrong-way': [0, 0.16].forEach((delay) => sound.beep(170, 0.14, delay, 0.22)); break;
    case 'rescue': sound.beep(330, 0.2); break;
    case 'finish': sound.fanfare(); break;
  }
}
