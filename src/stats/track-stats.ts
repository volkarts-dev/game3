import { racerName } from '../race/names';
import type { Race } from '../race/types';

/** What is remembered about one track. */
export interface TrackStats {
  /** Races driven to the end. */
  races: number;
  /** How many of them a person won. */
  playerWins: number;
  /** Fastest lap by anyone, the computer included. */
  record: { time: number; name: string } | null;
  /** Fastest lap by a person. */
  playerBest: number | null;
  /** Who drove it. Missing in statistics saved before players had names. */
  playerBestName?: string;
}

export const NO_STATS: TrackStats = { races: 0, playerWins: 0, record: null, playerBest: null };

export type Milestone = 'record' | 'player-best' | null;

/** Add a finished race. Also says whether a person set a new best lap in it. */
export function addRace(stats: TrackStats, race: Race): { stats: TrackStats; milestone: Milestone } {
  const next = { ...stats, races: stats.races + 1 };
  let milestone: Milestone = null;
  const byLap = race.racers.filter((r) => r.bestLap !== null).sort((a, b) => a.bestLap! - b.bestLap!);

  const player = byLap.find((r) => !r.skill);
  if (player && player.bestLap! < (stats.playerBest ?? Infinity)) {
    next.playerBest = player.bestLap;
    next.playerBestName = racerName(player);
    milestone = 'player-best';
  }
  const fastest = byLap[0];
  if (fastest && fastest.bestLap! < (stats.record?.time ?? Infinity)) {
    next.record = { time: fastest.bestLap!, name: racerName(fastest) };
    if (!fastest.skill) milestone = 'record';
  }
  if (race.racers.some((r) => !r.skill && r.place === 1 && r.finishTime !== null)) next.playerWins++;
  return { stats: next, milestone };
}
