import { describe, expect, it } from 'vitest';
import { AiDriver } from '../src/race/ai-driver';
import { IDLE, type Controls } from '../src/race/controls';
import { DIFFICULTIES, driversAt } from '../src/race/difficulty';
import { KICK_WINDOW } from '../src/race/kick-start';
import { createRace, STEP } from '../src/race/race';
import type { Race } from '../src/race/types';
import { buildTrack } from '../src/track/build';
import { FIGURE_EIGHT } from '../src/track/levels';
import { autopilot, run } from './helpers';

const track = buildTrack(FIGURE_EIGHT);

/** Start a race with the pedal down whenever `pedal` says so. The steering takes care of itself. */
function start(pedal: (time: number) => boolean, seconds = 5) {
  const race: Race = createRace(track, [0], 5);
  const drive = (): Controls => {
    if (!pedal(race.time)) return IDLE;
    return race.time < 0 ? { ...IDLE, throttle: 1 } : autopilot(track, race.racers[0].cart);
  };
  run(race, 3 + seconds, drive);
  return { race, launch: race.racers[0].launch, events: race.events.map((e) => e.type) };
}

const from = (time: number) => (t: number) => t >= time;
/** Seconds from the start signal to the end of the first lap. */
function firstLap(pedal: (time: number) => boolean): number {
  const race = createRace(track, [0], 5);
  const { cart } = race.racers[0];
  run(race, 30, () => (pedal(race.time) ? autopilot(track, cart) : IDLE), () => race.racers[0].lastLap !== null);
  return race.time;
}

describe('kick start', () => {
  it('rewards accelerating right around the start signal', () => {
    for (const time of [-KICK_WINDOW + 0.02, -0.05, 0, 0.05, KICK_WINDOW - 0.02]) {
      const { launch, events } = start(from(time));
      expect(launch.tried, `at ${time}`).toBe('kick');
      expect(events.filter((e) => e === 'kick')).toHaveLength(1);
      expect(launch.push).toBe(0);
    }
  });

  it('does nothing for a normal start, and says when it was too early', () => {
    expect(start(from(KICK_WINDOW + 0.02)).launch.tried).toBeNull();
    expect(start(from(-0.5)).launch.tried).toBe('early');
    expect(start(from(-0.5)).events).toContain('early');
  });

  it('cannot be had by holding or hammering the pedal', () => {
    expect(start(() => true).launch.tried).toBeNull();
    expect(start(from(-2)).launch.tried).toBeNull();
    expect(start((t) => Math.floor(t * 12) % 2 === 0).launch.tried).toBe('early');
  });

  it('forgives a press before the last light', () => {
    expect(start((t) => (t > -2.5 && t < -2) || t >= 0).launch.tried).toBe('kick');
  });

  it('gives a real but small lead', () => {
    // Holding the pedal all along is the quickest start without a kick.
    const gain = firstLap(() => true) - firstLap(from(0));
    expect(gain).toBeGreaterThan(0.2);
    expect(gain).toBeLessThan(0.8);
  });

  it('works for computer drivers as often as their skill says', () => {
    const starts = 300;
    for (let d = 0; d < DIFFICULTIES.length; d++) {
      for (const skill of driversAt(d)) {
        let kicks = 0;
        for (let seed = 0; seed < starts; seed++) {
          const race = createRace(track, [0], 5, [skill]);
          const driver = new AiDriver(skill, seed * 7919);
          // Only the moments around the start signal matter.
          race.time = -KICK_WINDOW - 0.05;
          run(race, 2 * KICK_WINDOW + 0.1, () => driver.controls(race, race.racers[0], STEP));
          const { tried } = race.racers[0].launch;
          expect(tried).not.toBe('early');
          if (tried === 'kick') kicks++;
        }
        expect(Math.abs(kicks / starts - skill.kickStart), `${skill.driver} at ${DIFFICULTIES[d].name}`).toBeLessThan(0.08);
      }
    }
  });
});
