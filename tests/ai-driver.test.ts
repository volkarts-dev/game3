import { describe, expect, it } from 'vitest';
import { AiDriver, CLUB, fillGrid, PRO, ROOKIE } from '../src/race/ai-driver';
import { IDLE } from '../src/race/controls';
import { createRace, STEP } from '../src/race/race';
import type { Skill } from '../src/race/types';
import { buildTrack } from '../src/track/build';
import { LEVELS } from '../src/track/levels';
import { distanceAt } from '../src/track/query';
import { autopilot, run } from './helpers';

const LAPS = 5;

function raceOf(track: ReturnType<typeof buildTrack>, skills: Skill[], seed: number) {
  const race = createRace(track, skills.map((_, i) => i), LAPS, skills);
  const drivers = skills.map((s, i) => new AiDriver(s, seed + i));
  const finished = run(race, 150, (i) => drivers[i].controls(race, race.racers[i], STEP), () => race.racers.every((r) => r.finishTime !== null));
  return { race, finished };
}

describe('filling the grid', () => {
  it('always makes four, with as many different skills as possible', () => {
    for (let players = 0; players <= 4; players++) expect(players + fillGrid(4 - players).length).toBe(4);
    expect(new Set(fillGrid(3)).size).toBe(3);
    expect(new Set(fillGrid(2)).size).toBe(2);
  });
});

describe('ending a race with computer drivers', () => {
  const track = buildTrack(LEVELS[0]);

  it('waits for the player when the computer wins', () => {
    const race = createRace(track, [0, 1], 1, [null, PRO]);
    const pro = new AiDriver(PRO, 1);
    const player = race.racers[0];
    // The player stands still for a long time and only then drives home.
    run(race, 60, (i) => (i === 1 ? pro.controls(race, race.racers[1], STEP) : IDLE));
    expect(race.racers[1].finishTime).not.toBeNull();
    expect(race.over).toBe(false);
    expect(run(race, 30, () => autopilot(track, player.cart), () => race.over)).toBe(true);
    expect(player.place).toBe(2);
  });

  it('does not make the player wait for a slow computer driver', () => {
    const race = createRace(track, [0, 1], 1, [null, ROOKIE]);
    const player = race.racers[0];
    expect(run(race, 40, (i) => (i === 0 ? autopilot(track, player.cart) : IDLE), () => race.over)).toBe(true);
    expect(race.time - player.finishTime!).toBeLessThan(5);
    expect(race.racers[1].finishTime).toBeNull();
  });
});

describe.each(LEVELS.map((level) => ({ name: level.name, level })))('computer drivers on $name', ({ level }) => {
  const track = buildTrack(level);

  it('are faster the better they are', () => {
    // Averaged over a few races, because each has its own mistakes.
    const seeds = [5, 60, 700, 8000];
    const [pro, club, rookie] = [PRO, CLUB, ROOKIE].map((s) => seeds.reduce((sum, seed) => {
      const { race, finished } = raceOf(track, [s], seed);
      expect(finished).toBe(true);
      expect(race.events.some((e) => e.type === 'rescue'), s.level).toBe(false);
      return sum + race.racers[0].finishTime! / seeds.length;
    }, 0));
    expect(club).toBeGreaterThan(pro * 1.01);
    expect(rookie).toBeGreaterThan(club * 1.01);
  });

  it('finish at most ten seconds apart', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { race } = raceOf(track, [PRO, CLUB, ROOKIE], seed * 131);
      const times = race.racers.map((r) => r.finishTime!);
      expect(Math.max(...times) - Math.min(...times), `seed ${seed * 131}`).toBeLessThanOrEqual(10);
    }
  });

  it('all make a mistake now and then, the pro least often', () => {
    const wide = [PRO, ROOKIE].map((s) => {
      let count = 0;
      for (const seed of [3, 40, 500]) {
        const race = createRace(track, [0], 99, [s]);
        const driver = new AiDriver(s, seed);
        let out = false;
        run(race, 60, () => {
          const { x, y } = race.racers[0].cart;
          const now = distanceAt(track, x, y) > level.halfWidth - 4;
          if (now && !out) count++;
          out = now;
          return driver.controls(race, race.racers[0], STEP);
        });
      }
      return count;
    });
    expect(wide[0]).toBeGreaterThan(0);
    expect(wide[1]).toBeGreaterThan(wide[0]);
  });

  it('finish in a pack, whatever their mistakes', () => {
    for (const seed of [1, 20, 300]) {
      const { race, finished } = raceOf(track, fillGrid(4), seed);
      expect(finished, `seed ${seed}`).toBe(true);
      expect(race.events.filter((e) => e.type === 'rescue').length).toBeLessThanOrEqual(1);
    }
  });
});
