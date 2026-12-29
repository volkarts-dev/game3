import type { Track } from '../track/types';
import type { Cart } from './cart';

export type Guidance = 'ok' | 'wrong-way' | 'missed-gate';

export interface Racer {
  player: number;
  cart: Cart;
  /** Gates passed in order since the start. Gate 0 is the start line. */
  gates: number;
  guidance: Guidance;
  wrongFor: number;
  missedFor: number;
  /** Seconds of blinking left after a rescue. */
  ghost: number;
  lapStart: number;
  lastLap: number | null;
  bestLap: number | null;
  finishTime: number | null;
  /** 1 = first */
  place: number;
}

export type RaceEvent =
  | { type: 'light'; left: number }
  | { type: 'go' }
  | { type: 'lap'; racer: Racer; final: boolean }
  | { type: 'finish'; racer: Racer }
  | { type: 'wrong-way'; racer: Racer }
  | { type: 'rescue'; racer: Racer }
  | { type: 'over' };

export interface Race {
  track: Track;
  laps: number;
  racers: Racer[];
  /** Negative during the countdown. */
  time: number;
  over: boolean;
  events: RaceEvent[];
}
