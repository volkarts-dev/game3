import { describe, expect, it } from 'vitest';
import { movePlace, type PickerPlace } from '../src/app/track-choice';

const track = (n: number): PickerPlace => ({ track: n, onDifficulty: false });
const bar = (n: number): PickerPlace => ({ track: n, onDifficulty: true });

describe('moving on the track picker', () => {
  it('goes round through the difficulty and both rows', () => {
    expect(movePlace(track(2), 0, -1)).toEqual(bar(2));
    expect(movePlace(bar(2), 0, 1)).toEqual(track(2));
    expect(movePlace(bar(2), 0, -1)).toEqual(track(6));
    expect(movePlace(track(6), 0, 1)).toEqual(bar(6));
    expect(movePlace(track(1), 0, 1)).toEqual(track(5));
  });

  it('steps through all tracks sideways', () => {
    expect(movePlace(track(3), 1, 0)).toEqual(track(4));
    expect(movePlace(track(0), -1, 0)).toEqual(track(7));
    expect(movePlace(track(7), 1, 0)).toEqual(track(0));
  });
});
