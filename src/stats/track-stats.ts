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
  /** The best laps by people, fastest first, one per person and race. */
  top: LapEntry[];
  /** Fastest lap by a computer driver. It only counts for the lap record. */
  computerBest: LapEntry | null;
}

export const NO_STATS: TrackStats = { races: 0, playerWins: 0, top: [], computerBest: null };

export type Milestone = 'record' | 'player-best' | null;

/** A person who made it into the top ten. */
export interface NewEntry {
  player: number;
  /** Index in the top ten. */
  place: number;
  time: number;
}

export interface Recorded { stats: TrackStats; milestone: Milestone; entered: NewEntry[] }

/** Fastest lap by anyone, and whether a computer driver holds it. */
export function lapRecord({ top, computerBest }: TrackStats): (LapEntry & { computer: boolean }) | null {
  const [best] = top;
  if (computerBest && (!best || computerBest.time <= best.time)) return { ...computerBest, computer: true };
  return best ? { ...best, computer: false } : null;
}

const fastest = (entries: LapEntry[]) => [...entries].sort((a, b) => a.time - b.time);

/** The best laps of a race so far, by people or by the computer. */
const lapsOf = (race: Race, computer: boolean) => (
  race.racers.filter((r) => r.bestLap !== null && (r.skill !== null) === computer)
    .map((racer) => ({ racer, entry: { time: racer.bestLap!, name: racerName(racer) } }))
);

/** The top ten together with the people in a race, and which of their laps made it. */
function rankLaps(stats: TrackStats, race: Race) {
  const laps = lapsOf(race, false);
  const top = fastest([...stats.top, ...laps.map((l) => l.entry)]).slice(0, TOP);
  return { top, made: laps.filter((l) => top.includes(l.entry)) };
}

/** The people whose best lap so far is a top ten time. */
export const topTenRacers = (stats: TrackStats, race: Race) => new Set(rankLaps(stats, race).made.map((l) => l.racer));

/** Add a finished race. Also says who entered the top ten, and whether a person set a new best lap. */
export function addRace(stats: TrackStats, race: Race): Recorded {
  const { top, made } = rankLaps(stats, race);
  const entered = made.map(({ racer, entry }) => ({ player: racer.player, place: top.indexOf(entry), time: entry.time }));
  const won = race.racers.some((r) => !r.skill && r.place === 1 && r.finishTime !== null);
  const [computerBest = null] = fastest([...(stats.computerBest ? [stats.computerBest] : []), ...lapsOf(race, true).map((l) => l.entry)]);
  const next = { races: stats.races + 1, playerWins: stats.playerWins + (won ? 1 : 0), top, computerBest };
  const milestone = !entered.some((e) => e.place === 0) ? null : lapRecord(next)!.computer ? 'player-best' : 'record';
  return { stats: next, milestone, entered };
}

/** Put the name a player entered into the top ten. */
export function renameEntry(stats: TrackStats, place: number, name: string): TrackStats {
  return { ...stats, top: stats.top.map((e, i) => (i === place ? { ...e, name } : e)) };
}

/** How statistics were saved when computer drivers were still in the top ten. */
interface MixedStats {
  races: number;
  playerWins: number;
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
export function readStats(saved: TrackStats | MixedStats | OldStats | undefined): TrackStats {
  if (!saved) return NO_STATS;
  if ('computerBest' in saved) return saved;
  const { races, playerWins } = saved;
  if ('top' in saved) {
    const clean = ({ time, name }: LapEntry) => ({ time, name });
    const computer = saved.top.find((e) => e.computer);
    return { races, playerWins, top: saved.top.filter((e) => !e.computer).map(clean), computerBest: computer ? clean(computer) : null };
  }
  const { record, playerBest, playerBestName } = saved;
  const isPlayers = record !== null && record.time === playerBest;
  const top = isPlayers ? [record] : playerBest === null ? [] : [{ time: playerBest, name: playerBestName ?? '???' }];
  return { races, playerWins, top, computerBest: isPlayers ? null : record };
}
