import { describe, expect, it } from 'vitest';
import { driversAt, NORMAL } from '../src/race/difficulty';
import { createRace } from '../src/race/race';
import { addRace, lapRecord, NO_STATS, readStats, renameEntry, topTenRacers, type TrackStats } from '../src/stats/track-stats';
import type { Race } from '../src/race/types';
import { buildTrack } from '../src/track/build';
import { FIGURE_EIGHT } from '../src/track/levels';

const [PRO] = driversAt(NORMAL);
const track = buildTrack(FIGURE_EIGHT);

/** A finished race of P1 against ZOE with the given best laps. */
function finished(player: number | null, zoe: number, winner: 'P1' | 'ZOE') {
  const race = createRace(track, [0, 1], 3, [null, PRO]);
  const [p1, cpu] = race.racers;
  Object.assign(p1, { bestLap: player, finishTime: player && player * 3, place: winner === 'P1' ? 1 : 2 });
  Object.assign(cpu, { bestLap: zoe, finishTime: zoe * 3, place: winner === 'P1' ? 2 : 1 });
  return race;
}

const names = (stats: TrackStats) => stats.top.map((e) => `${e.name} ${e.time}`);

describe('track statistics', () => {
  it('counts races and player wins, and says who set the best lap', () => {
    const first = addRace(NO_STATS, finished(12, 11, 'ZOE'));
    expect(first.stats).toEqual({ races: 1, playerWins: 0, top: [{ time: 12, name: 'P1' }], computerBest: { time: 11, name: 'ZOE' } });
    expect(lapRecord(first.stats)).toEqual({ time: 11, name: 'ZOE', computer: true });
    expect(first.milestone).toBe('player-best');

    const second = addRace(first.stats, finished(10.5, 11.2, 'P1'));
    expect(second.stats).toMatchObject({ races: 2, playerWins: 1 });
    expect(names(second.stats)).toEqual(['P1 10.5', 'P1 12']);
    expect(second.milestone).toBe('record');
    expect(lapRecord(second.stats)).toEqual({ time: 10.5, name: 'P1', computer: false });

    const slower = addRace(second.stats, finished(13, 12, 'ZOE'));
    expect(slower.stats).toMatchObject({ races: 3, playerWins: 1 });
    expect(slower.milestone).toBeNull();
  });

  it('copes with a player who never finished a lap', () => {
    const { stats, milestone, entered } = addRace(NO_STATS, finished(null, 11, 'ZOE'));
    expect(stats).toMatchObject({ top: [], computerBest: { time: 11, name: 'ZOE' } });
    expect(milestone).toBeNull();
    expect(entered).toEqual([]);
    expect(NO_STATS).toMatchObject({ top: [], computerBest: null });
    expect(lapRecord(NO_STATS)).toBeNull();
  });

  it('reads statistics from before the top ten', () => {
    const old = { races: 3, playerWins: 1 };
    expect(readStats({ ...old, record: { time: 9, name: 'ZOE' }, playerBest: 10 }))
      .toEqual({ ...old, top: [{ time: 10, name: '???' }], computerBest: { time: 9, name: 'ZOE' } });
    expect(readStats({ ...old, record: { time: 9, name: 'DAN' }, playerBest: 9, playerBestName: 'DAN' }))
      .toEqual({ ...old, top: [{ time: 9, name: 'DAN' }], computerBest: null });
    expect(readStats({ ...old, record: null, playerBest: null })).toEqual({ ...old, top: [], computerBest: null });
    expect(readStats(undefined)).toBe(NO_STATS);
  });

  it('takes the computer drivers out of an earlier top ten, but not a person of the same name', () => {
    const mixed = {
      races: 3, playerWins: 1,
      top: [{ time: 9, name: 'ZOE', computer: true }, { time: 9.5, name: 'DAN' }, { time: 9.8, name: 'MAX', computer: true }, { time: 10, name: 'ZOE' }],
    };
    const stats = readStats(mixed);
    expect(stats).toEqual({ races: 3, playerWins: 1, top: [{ time: 9.5, name: 'DAN' }, { time: 10, name: 'ZOE' }], computerBest: { time: 9, name: 'ZOE' } });
    expect(readStats(stats)).toBe(stats);
  });
});

describe('the top ten', () => {
  /** Ten laps by people, from 10 to 19 seconds. */
  const full: TrackStats = { races: 10, playerWins: 5, computerBest: null, top: Array.from({ length: 10 }, (_, i) => ({ time: 10 + i, name: `N${i}` })) };

  it('lets a lap in that beats one of the ten, and drops the last', () => {
    const { stats, entered } = addRace(full, finished(12.5, 30, 'P1'));
    expect(entered).toEqual([{ player: 0, place: 3, time: 12.5 }]);
    expect(stats.top).toHaveLength(10);
    expect(stats.top[3].name).toBe('P1');
    expect(stats.top[9].name).toBe('N8');
  });

  it('keeps a slower lap out, and an older one ahead of an equal new one', () => {
    expect(addRace(full, finished(19.5, 30, 'P1')).entered).toEqual([]);
    expect(addRace(full, finished(19, 30, 'P1')).entered).toEqual([]);
    expect(addRace(full, finished(12, 30, 'P1')).entered[0].place).toBe(3);
  });

  it('lets several players in at once', () => {
    const race = createRace(track, [0, 1, 2, 3], 3, [null, null, PRO, null]);
    race.racers.forEach((r, i) => { r.bestLap = [15.5, 11.5, 10.5, 25][i]; });
    const { stats, entered } = addRace(full, race);
    expect(entered).toEqual([{ player: 0, place: 7, time: 15.5 }, { player: 1, place: 2, time: 11.5 }]);
    expect(entered.map((e) => stats.top[e.place].name)).toEqual(['P1', 'P2']);
  });

  it('has no computer drivers, who only keep their best lap for the record', () => {
    let { stats } = addRace(NO_STATS, finished(12, 11, 'ZOE'));
    stats = addRace(stats, finished(12.5, 10.8, 'ZOE')).stats;
    stats = addRace(stats, finished(13, 11.4, 'ZOE')).stats;
    expect(names(stats)).toEqual(['P1 12', 'P1 12.5', 'P1 13']);
    expect(stats.computerBest).toEqual({ time: 10.8, name: 'ZOE' });
  });

  it('knows during the race which player is in it', () => {
    const players = (race: Race) => [...topTenRacers(full, race)].map((r) => r.player);
    expect(players(finished(null, 8, 'ZOE'))).toEqual([]);
    expect(players(finished(19.5, 8, 'ZOE'))).toEqual([]);
    // Faster laps by the computer do not push anyone out.
    expect(players(finished(18.8, 8, 'ZOE'))).toEqual([0]);
  });

  it('has room for only one of two laps that beat the last', () => {
    const race = createRace(track, [0, 1], 3);
    race.racers.forEach((r, i) => { r.bestLap = [18.8, 18.5][i]; });
    expect([...topTenRacers(full, race)].map((r) => r.player)).toEqual([1]);
  });

  it('takes the name a player enters afterwards', () => {
    const { stats, entered } = addRace(NO_STATS, finished(12, 11, 'ZOE'));
    expect(names(renameEntry(stats, entered[0].place, 'DAN'))).toEqual(['DAN 12']);
  });
});
