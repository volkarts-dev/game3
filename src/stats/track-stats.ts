import { racerName } from '../race/names';
import type { Race } from '../race/types';

export const TOP = 10;

/** One line of the top ten. */
export interface LapEntry {
  time: number;
  name: string;
  /** Set for computer drivers. */
  computer?: boolean;
}

/** What is remembered about one track. */
export interface TrackStats {
  /** Races driven to the end. */
  races: number;
  /** How many of them a person won. */
  playerWins: number;
  /** The best laps, fastest first: one per person and race, and only the best ever of each computer driver. */
  top: LapEntry[];
}

export const NO_STATS: TrackStats = { races: 0, playerWins: 0, top: [] };

export type Milestone = 'record' | 'player-best' | null;

/** A person who made it into the top ten. */
export interface NewEntry {
  player: number;
  /** Index in the top ten. */
  place: number;
  time: number;
}

export interface Recorded { stats: TrackStats; milestone: Milestone; entered: NewEntry[] }

/** Fastest lap by a person. The computer drivers take three places at most, so it is always in the list. */
export const playerBest = (stats: TrackStats) => stats.top.find((e) => !e.computer) ?? null;

/** The top ten together with the best laps of a race, and which of those made it. */
function rankLaps(stats: TrackStats, race: Race) {
  const laps = race.racers.filter((r) => r.bestLap !== null).map((racer) => {
    const entry: LapEntry = { time: racer.bestLap!, name: racerName(racer) };
    if (racer.skill) entry.computer = true;
    return { racer, entry };
  });
  const top = [...stats.top, ...laps.map((l) => l.entry)]
    .sort((a, b) => a.time - b.time)
    .filter((e, i, all) => !e.computer || all.findIndex((o) => o.computer && o.name === e.name) === i)
    .slice(0, TOP);
  return { top, made: laps.filter((l) => top.includes(l.entry)) };
}

/** The racers whose best lap so far is a top ten time. */
export const topTenRacers = (stats: TrackStats, race: Race) => new Set(rankLaps(stats, race).made.map((l) => l.racer));

/** Add a finished race. Also says which people entered the top ten, and whether one set a new best lap. */
export function addRace(stats: TrackStats, race: Race): Recorded {
  const { top, made } = rankLaps(stats, race);
  const entered = made.filter((l) => !l.entry.computer)
    .map(({ racer, entry }) => ({ player: racer.player, place: top.indexOf(entry), time: entry.time }));
  const won = race.racers.some((r) => !r.skill && r.place === 1 && r.finishTime !== null);
  const next = { races: stats.races + 1, playerWins: stats.playerWins + (won ? 1 : 0), top };
  const best = playerBest(next);
  const milestone = !best || stats.top.includes(best) ? null : best === top[0] ? 'record' : 'player-best';
  return { stats: next, milestone, entered };
}

/** Put the name a player entered into the top ten. */
export function renameEntry(stats: TrackStats, place: number, name: string): TrackStats {
  return { ...stats, top: stats.top.map((e, i) => (i === place ? { ...e, name } : e)) };
}

/** How statistics were saved before there was a top ten. */
interface OldStats {
  races: number;
  playerWins: number;
  record: { time: number; name: string } | null;
  playerBest: number | null;
  playerBestName?: string;
}

/** Statistics as they were saved, by this version or the one before. */
export function readStats(saved: TrackStats | OldStats | undefined): TrackStats {
  if (!saved) return NO_STATS;
  if ('top' in saved) return saved;
  const { races, playerWins, record, playerBest: best, playerBestName } = saved;
  const top: LapEntry[] = [];
  const isPlayers = record !== null && record.time === best;
  if (record) top.push(isPlayers ? record : { ...record, computer: true });
  if (best !== null && !isPlayers) top.push({ time: best, name: playerBestName ?? '???' });
  return { races, playerWins, top };
}
