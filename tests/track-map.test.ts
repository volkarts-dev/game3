import { describe, expect, it } from 'vitest';
import { buildCentreline } from '../src/track/centreline';
import { LEVELS } from '../src/track/levels';
import { buildTrackMap, type Run } from '../src/ui/track-map';

const pixels = (runs: Run[]) => new Set(runs.flatMap(([x, y, w, h]) => (
  Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`))));

describe.each(LEVELS.map((level) => ({ name: level.name, level })))('map of $name', ({ level }) => {
  const line = buildCentreline(level);
  const map = buildTrackMap(line, level);
  const { tx, ty } = line.samples[0];
  const [cx, cy] = map.lap[0];
  const start = [...pixels(map.start)].map((p) => p.split(',').map(Number));

  it('has a start line that is the same on both sides of the track', () => {
    const own = pixels(map.start);
    for (const [x, y] of start) expect(own).toContain(`${2 * cx - 1 - x},${2 * cy - 1 - y}`);
  });

  it('has a start line at a right angle to the track', () => {
    for (const [x, y] of start) expect(Math.abs((x + 0.5 - cx) * tx + (y + 0.5 - cy) * ty)).toBeLessThan(1.1);
  });

  it('has a start line that goes equally far over the outline on both sides', () => {
    const road = pixels(map.road);
    const outline = pixels(map.outline);
    const over = [1, -1].map((side) => {
      const half = start.filter(([x, y]) => side * (-(x + 0.5 - cx) * ty + (y + 0.5 - cy) * tx) > 0).map(([x, y]) => `${x},${y}`);
      const outside = half.filter((p) => !road.has(p));
      return { edge: outside.filter((p) => outline.has(p)).length, past: outside.filter((p) => !outline.has(p)).length };
    });
    expect(over[0]).toEqual(over[1]);
    expect(over[0].edge).toBeGreaterThan(0);
    expect(over[0].past).toBeGreaterThan(0);
  });
});
