import type { Track } from '../track/types';
import type { Cart } from './cart';
import type { Launch } from './kick-start';

export type Guidance = 'ok' | 'wrong-way' | 'missed-gate';

/** How well a computer driver drives. */
export interface Skill {
  /** Three letters, like in an arcade high score list. */
  driver: string;
  level: string;
  /** Share of the cart's top speed it dares on a straight. */
  topSpeed: number;
  /** Sideways pull it accepts in a bend; more means faster corners. */
  cornering: number;
  /** 0 stays in the middle, 1 uses the whole inside of a bend. */
  racingLine: number;
  /** How far it drifts from side to side, in pixels. */
  wander: number;
  /** Chance of a kick start, from 0 to 1. */
  kickStart: number;
  /** Seconds until it moves off after the start signal without a kick start. Longer than the kick window. */
  reaction: number;
  /** Mistakes per minute, on average. */
  mistakes: number;
}

export interface Racer {
  player: number;
  /** The name a person entered, or an empty string. */
  name: string;
  /** Set for computer drivers, null for people. */
  skill: Skill | null;
  cart: Cart;
  launch: Launch;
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
  | { type: 'kick'; racer: Racer }
  | { type: 'early'; racer: Racer }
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
