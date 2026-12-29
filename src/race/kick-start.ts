import { TOP_SPEED } from './cart';
import type { Race, Racer } from './types';

/** Accelerating this close to the start signal, in seconds before or after it, gives a kick start. */
export const KICK_WINDOW = 0.18;
/** Only the first try since the last light counts, so hammering the pedal does not help. */
const TRY_FROM = -1;
const PEDAL_DOWN = 0.3;
const KICK_TIME = 0.35;
const KICK_PULL = 330;

/** How a racer gets off the line. */
export interface Launch {
  /** Whether the pedal was down in the last step. */
  pedal: boolean;
  tried: 'early' | 'kick' | null;
  /** Seconds of extra push left. */
  push: number;
}

/** A pedal that is held since before the race has to be let go first. */
export const newLaunch = (): Launch => ({ pedal: true, tried: null, push: 0 });

/** Watch for the moment a player accelerates around the start signal. */
export function watchPedal(race: Race, racer: Racer, throttle: number): void {
  const { launch } = racer;
  if (racer.skill || race.time > KICK_WINDOW) return;
  const down = throttle > PEDAL_DOWN;
  const pressed = down && !launch.pedal;
  launch.pedal = down;
  if (!pressed || launch.tried || race.time < TRY_FROM) return;
  launch.tried = race.time < -KICK_WINDOW ? 'early' : 'kick';
  if (launch.tried === 'kick') launch.push = KICK_TIME;
  race.events.push({ type: launch.tried, racer });
}

/** Push a cart that got a kick start along its nose. */
export function applyKick({ launch, cart }: Racer, dt: number): void {
  if (launch.push <= 0) return;
  launch.push = Math.max(0, launch.push - dt);
  if (cart.forward >= TOP_SPEED) return;
  cart.vx += Math.cos(cart.angle) * KICK_PULL * dt;
  cart.vy += Math.sin(cart.angle) * KICK_PULL * dt;
}
