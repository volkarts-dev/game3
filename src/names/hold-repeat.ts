const DELAY = 0.4;
const EVERY = 0.09;

/** Repeats a step while a direction is held, as a keyboard does. */
export class HoldRepeat {
  private wait = DELAY;

  /** Call on the first press, which makes its own step. */
  restart(): void {
    this.wait = DELAY;
  }

  /** How many extra steps are due after holding for another `dt` seconds. */
  steps(dt: number): number {
    this.wait -= dt;
    let due = 0;
    while (this.wait <= 0) {
      due++;
      this.wait += EVERY;
    }
    return due;
  }
}
