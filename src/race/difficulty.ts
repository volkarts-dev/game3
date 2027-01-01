import type { Skill } from './types';

type Ability = Omit<Skill, 'driver' | 'level'>;

interface Difficulty {
  name: string;
  /** How Zoe drives. The others are measured against her. */
  zoe: Ability;
  /**
   * How far the others are off her. Slow drivers lose more time through the same weakness than fast ones,
   * so this evens out the gaps at the finish.
   */
  spread: number;
}

/**
 * From Zoe as good as Max is at normal, up to Zoe without mistakes. Tuned so that the gaps between the
 * drivers are the same at every difficulty: after five laps on any track, the last of them is at most ten
 * seconds behind the first.
 */
export const DIFFICULTIES: Difficulty[] = [
  { name: 'BEGINNER', spread: 0.92, zoe: { topSpeed: 0.905, cornering: 338, racingLine: 0.45, wander: 4, kickStart: 0.35, reaction: 0.3, mistakes: 4.3 } },
  { name: 'EASY', spread: 0.96, zoe: { topSpeed: 0.9175, cornering: 354, racingLine: 0.525, wander: 2, kickStart: 0.45, reaction: 0.25, mistakes: 3.5 } },
  { name: 'NORMAL', spread: 1, zoe: { topSpeed: 0.93, cornering: 370, racingLine: 0.6, wander: 0, kickStart: 0.55, reaction: 0.2, mistakes: 2.7 } },
  { name: 'HARD', spread: 1.09, zoe: { topSpeed: 0.9425, cornering: 386, racingLine: 0.675, wander: 0, kickStart: 0.65, reaction: 0.2, mistakes: 1.35 } },
  { name: 'EXPERT', spread: 1.19, zoe: { topSpeed: 0.955, cornering: 402, racingLine: 0.75, wander: 0, kickStart: 0.75, reaction: 0.2, mistakes: 0 } },
];
export const NORMAL = 2;

/** What Max and Bob do better or worse than Zoe. */
const MAX: Ability = { topSpeed: -0.025, cornering: -32, racingLine: -0.15, wander: 4, kickStart: -0.2, reaction: 0.1, mistakes: 1.6 };
const BOB: Ability = { topSpeed: -0.055, cornering: -58, racingLine: -0.35, wander: 6, kickStart: -0.3, reaction: 0.25, mistakes: 3.3 };

const shift = (a: Ability, by: Ability, amount: number): Ability => ({
  topSpeed: a.topSpeed + by.topSpeed * amount,
  cornering: a.cornering + by.cornering * amount,
  racingLine: a.racingLine + by.racingLine * amount,
  wander: a.wander + by.wander * amount,
  kickStart: a.kickStart + by.kickStart * amount,
  reaction: a.reaction + by.reaction * amount,
  mistakes: a.mistakes + by.mistakes * amount,
});

/** The three computer drivers at a difficulty, best first. */
export function driversAt(difficulty: number): [pro: Skill, club: Skill, rookie: Skill] {
  const { zoe, spread } = DIFFICULTIES[difficulty];
  return [
    { driver: 'ZOE', level: 'PRO', ...zoe },
    { driver: 'MAX', level: 'CLUB', ...shift(zoe, MAX, spread) },
    { driver: 'BOB', level: 'ROOKIE', ...shift(zoe, BOB, spread) },
  ];
}

/** The computer drivers that fill up a grid with this many free places: always as mixed as possible. */
export function fillGrid(free: number, difficulty = NORMAL): Skill[] {
  const [pro, club, rookie] = driversAt(difficulty);
  return [[], [club], [pro, rookie], [pro, club, rookie]][free] ?? [pro, club, rookie, club];
}
