import type { Cart } from './cart';
import { IDLE, type Controls } from './controls';

/** Where the player wants to go: a screen direction, and how hard (0..1). */
export interface Heading { angle: number; power: number }

/** Beyond this the target is behind the cart: back up and swing the nose round. */
const TURN_ROUND = 2.2;
const TURNED_ENOUGH = 1.5;
const STUCK_SPEED = 14;
const STUCK_AFTER = 0.45;
const BACK_OFF = 0.55;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns "drive that way" into pedals and steering, and gets the cart off walls by itself. */
export class HeadingDriver {
  private turning = false;
  private stuckFor = 0;
  private backOff = 0;

  reset(): void {
    this.turning = false;
    this.stuckFor = 0;
    this.backOff = 0;
  }

  controls(cart: Cart, heading: Heading | null, dt: number): Controls {
    if (!heading) {
      this.reset();
      return IDLE;
    }
    const error = wrap(heading.angle - cart.angle);
    const off = Math.abs(error);
    this.turning = off > (this.turning ? TURNED_ENOUGH : TURN_ROUND);

    this.stuckFor = !this.turning && Math.abs(cart.forward) < STUCK_SPEED ? this.stuckFor + dt : 0;
    if (this.stuckFor > STUCK_AFTER) {
      this.stuckFor = 0;
      this.backOff = BACK_OFF;
    }
    this.backOff = Math.max(0, this.backOff - dt);

    const steer = Math.max(-1, Math.min(1, error * 3));
    // In reverse the nose swings the other way.
    if (this.turning || this.backOff > 0) return { throttle: 0, brake: 1, steer: cart.forward < 0 ? -steer : steer };
    return { throttle: heading.power * (off > 0.8 ? 0.5 : 1), brake: 0, steer };
  }
}
