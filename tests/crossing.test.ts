import { describe, expect, it } from 'vitest';
import { buildTrack } from '../src/track/build';
import { FIGURE_EIGHT } from '../src/track/levels';
import { locate } from '../src/track/query';

const track = buildTrack(FIGURE_EIGHT);

describe('track', () => {
  it('is a figure 8 with one wide crossing', () => {
    expect(track.crossings).toHaveLength(1);
  });

  it('keeps a cart on its own branch across the crossing', () => {
    for (const i of [track.crossings[0].first, track.crossings[0].second]) {
      let at = i - 25;
      for (let k = i - 25; k <= i + 25; k++) {
        at = locate(track, track.samples[k].x, track.samples[k].y, at);
        expect(Math.abs(at - k)).toBeLessThanOrEqual(1);
      }
    }
  });
});
