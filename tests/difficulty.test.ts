import { describe, expect, it } from 'vitest';
import { AiDriver } from '../src/race/ai-driver';
import { DIFFICULTIES, driversAt, fillGrid, NORMAL } from '../src/race/difficulty';
import { createRace, STEP } from '../src/race/race';
import { buildTrack } from '../src/track/build';
import { LEVELS } from '../src/track/levels';
import { distanceAt } from '../src/track/query';
import { run } from './helpers';

const TRACKS = LEVELS.map(buildTrack);
const SEEDS = [131, 262, 393, 524, 655, 786];

/** Average finish of Zoe, and how far the others are behind her, over five laps on every track. */
function season(difficulty: number) {
  const skills = driversAt(difficulty);
  const total = [0, 0, 0];
  let widest = 0;
  for (const track of TRACKS) {
    for (const seed of SEEDS) {
      const race = createRace(track, [0, 1, 2], 5, skills);
      const drivers = skills.map((s, i) => new AiDriver(s, seed + i));
      run(race, 200, (i) => drivers[i].controls(race, race.racers[i], STEP), () => race.racers.every((r) => r.finishTime !== null));
      const times = race.racers.map((r) => r.finishTime ?? Infinity);
      times.forEach((t, i) => { total[i] += t / (TRACKS.length * SEEDS.length); });
      widest = Math.max(widest, Math.max(...times) - Math.min(...times));
    }
  }
  const [zoe, max, bob] = total;
  return { zoe, maxBehind: max - zoe, bobBehind: bob - zoe, widest };
}

describe('difficulties', () => {
  it('make every driver better step by step', () => {
    for (let d = 1; d < DIFFICULTIES.length; d++) {
      driversAt(d).forEach((skill, i) => {
        const easier = driversAt(d - 1)[i];
        expect(skill.topSpeed).toBeGreaterThan(easier.topSpeed);
        expect(skill.cornering).toBeGreaterThan(easier.cornering);
        expect(skill.mistakes).toBeLessThan(easier.mistakes);
        expect(skill.kickStart).toBeGreaterThan(easier.kickStart);
      });
    }
  });

  it('start with Zoe as good as Max is at normal', () => {
    const { driver: _zoe, level: _pro, ...weakest } = driversAt(0)[0];
    const max = driversAt(NORMAL)[1];
    for (const [key, value] of Object.entries(weakest)) expect(max[key as keyof typeof weakest], key).toBeCloseTo(value, 6);
  });

  it('end with a Zoe who never leaves the road', () => {
    const [zoe] = fillGrid(3, DIFFICULTIES.length - 1);
    for (const track of TRACKS) {
      const race = createRace(track, [0], 10, [zoe]);
      const driver = new AiDriver(zoe, 7);
      let furthest = 0;
      const finished = run(race, 250, () => {
        const { x, y } = race.racers[0].cart;
        furthest = Math.max(furthest, distanceAt(track, x, y));
        return driver.controls(race, race.racers[0], STEP);
      }, () => race.racers[0].finishTime !== null);
      expect(finished).toBe(true);
      expect(furthest, track.level.name).toBeLessThan(track.level.halfWidth);
    }
  }, 30_000);

  const normal = season(NORMAL);

  it.each(DIFFICULTIES.map(({ name }, d) => ({ name, d })))('keep the gaps between the drivers: $name', ({ d }) => {
    const { zoe, maxBehind, bobBehind, widest } = d === NORMAL ? normal : season(d);
    expect(Math.abs(maxBehind - normal.maxBehind)).toBeLessThan(0.5);
    expect(Math.abs(bobBehind - normal.bobBehind)).toBeLessThan(0.5);
    expect(widest).toBeLessThanOrEqual(10);
    // Each step is worth about a second over five laps.
    const steps = d - NORMAL;
    expect((normal.zoe - zoe) * Math.sign(steps)).toBeGreaterThanOrEqual(Math.abs(steps) * 0.8);
  }, 30_000);
});
