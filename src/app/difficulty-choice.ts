import { mod } from '../core/math';
import { loadObject, saveObject } from '../core/storage';
import { DIFFICULTIES, NORMAL } from '../race/difficulty';

const KEY = 'backyard-rc:settings';

/** The chosen difficulty, remembered in this browser. */
export class DifficultyChoice {
  private index: number;

  constructor() {
    const { difficulty } = loadObject<unknown>(KEY);
    this.index = typeof difficulty === 'number' && difficulty in DIFFICULTIES ? difficulty : NORMAL;
  }

  get value(): number {
    return this.index;
  }

  /** One step easier or harder, stopping at the ends. */
  change(by: number): void {
    this.set(Math.max(0, Math.min(DIFFICULTIES.length - 1, this.index + by)));
  }

  /** For a single button: one step harder, and from the hardest back to the easiest. */
  next(): void {
    this.set(mod(this.index + 1, DIFFICULTIES.length));
  }

  private set(index: number): void {
    this.index = index;
    saveObject(KEY, { difficulty: index });
  }
}
