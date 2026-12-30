import { racerName } from '../race/names';
import type { Race } from '../race/types';

export const TOP = 10;

export interface LapEntry { time: number; name: string }

/** What is remembered about one track. */
export interface TrackStats {
  /** Races driven to the end. */
  races: number;
  /** How many of them a person won. */
  playerWins: number;
  /** The best laps by people, fastest first, one per person and race. Computer drivers do not count. */
  top: LapEntry[];
}

export const NO_STATS: TrackStats = { races: 0, playerWins: 0, top: [] };

/** A person who made it into the top ten. */
export interface NewEntry {
  player: number;
  /** Index in the top ten. */
  place: number;
  time: number;
}

export interface Recorded {
  stats: TrackStats;
  entered: NewEntry[];
  /** Someone drove the best lap so far. */
  newBest: boolean;
}

/** The top ten together with the people in a race, and which of their laps made it. */
function rankLaps(stats: TrackStats, race: Race) {
  const laps = race.racers.filter((r) => !r.skill && r.bestLap !== null)
    .map((racer) => ({ racer, entry: { time: racer.bestLap!, name: racerName(racer) } }));
  const top = [...stats.top, ...laps.map((l) => l.entry)].sort((a, b) => a.time - b.time).slice(0, TOP);
  return { top, made: laps.filter((l) => top.includes(l.entry)) };
}

/** The people whose best lap so far is a top ten time. */
export const topTenRacers = (stats: TrackStats, race: Race) => new Set(rankLaps(stats, race).made.map((l) => l.racer));

/** Add a finished race. Also says who entered the top ten. */
export function addRace(stats: TrackStats, race: Race): Recorded {
  const { top, made } = rankLaps(stats, race);
  const entered = made.map(({ racer, entry }) => ({ player: racer.player, place: top.indexOf(entry), time: entry.time }));
  const won = race.racers.some((r) => !r.skill && r.place === 1 && r.finishTime !== null);
  return {
    stats: { races: stats.races + 1, playerWins: stats.playerWins + (won ? 1 : 0), top },
    entered,
    newBest: entered.some((e) => e.place === 0),
  };
}

/** Put the name a player entered into the top ten. */
export function renameEntry(stats: TrackStats, place: number, name: string): TrackStats {
  return { ...stats, top: stats.top.map((e, i) => (i === place ? { ...e, name } : e)) };
}

/** Saved statistics. Earlier versions also had computer drivers in the top ten. */
interface SavedStats extends TrackStats {
  top: (LapEntry & { computer?: boolean })[];
}

/** How they were saved before there was a top ten. */
interface OldStats {
  races: number;
  playerWins: number;
  record: LapEntry | null;
  playerBest: number | null;
  playerBestName?: string;
}

/** Statistics as they were saved, by this version or an earlier one. */
export function readStats(saved: SavedStats | OldStats | undefined): TrackStats {
  if (!saved) return NO_STATS;
  const { races, playerWins } = saved;
  if ('top' in saved) {
    return { races, playerWins, top: saved.top.filter((e) => !e.computer).map(({ time, name }) => ({ time, name })) };
  }
  const { record, playerBest, playerBestName } = saved;
  if (playerBest === null) return { races, playerWins, top: [] };
  const name = playerBestName ?? (record?.time === playerBest ? record.name : '???');
  return { races, playerWins, top: [{ time: playerBest, name }] };
}
