import { describe, expect, it } from 'vitest';
import { driversAt, NORMAL } from '../src/race/difficulty';
import { createRace } from '../src/race/race';
import { addRace, NO_STATS } from '../src/stats/track-stats';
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

describe('track statistics', () => {
  it('counts races and player wins, and keeps the lap record with its holder', () => {
    const first = addRace(NO_STATS, finished(12, 11, 'ZOE'));
    expect(first.stats).toEqual({ races: 1, playerWins: 0, record: { time: 11, name: 'ZOE' }, playerBest: 12, playerBestName: 'P1' });
    expect(first.milestone).toBe('player-best');

    const second = addRace(first.stats, finished(10.5, 11.2, 'P1'));
    expect(second.stats).toEqual({ races: 2, playerWins: 1, record: { time: 10.5, name: 'P1' }, playerBest: 10.5, playerBestName: 'P1' });
    expect(second.milestone).toBe('record');

    const slower = addRace(second.stats, finished(13, 12, 'ZOE'));
    expect(slower.stats).toEqual({ ...second.stats, races: 3 });
    expect(slower.milestone).toBeNull();
  });

  it('credits laps to the name a player entered', () => {
    const race = finished(10, 11, 'P1');
    race.racers[0].name = 'DAN';
    const { stats } = addRace(NO_STATS, race);
    expect(stats.record?.name).toBe('DAN');
    expect(stats.playerBestName).toBe('DAN');
  });

  it('copes with a player who never finished a lap', () => {
    const { stats, milestone } = addRace(NO_STATS, finished(null, 11, 'ZOE'));
    expect(stats.playerBest).toBeNull();
    expect(milestone).toBeNull();
    expect(NO_STATS.races).toBe(0);
  });
});
