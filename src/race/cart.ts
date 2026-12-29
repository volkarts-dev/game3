import { gridSlot, locate, onGrass } from '../track/query';
import type { Track } from '../track/types';
import { hitCircle, hitFence } from './collisions';
import type { Controls } from './controls';

export const TOP_SPEED = 180;

const ACCEL = 200;
const BRAKE = 340;
const REVERSE_SPEED = 65;
const COAST = 45;
const TURN_RATE = 3.7;

export interface Cart {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** Nearest centreline sample on the branch the cart drives on. */
  sample: number;
  grass: boolean;
  /** Sideways speed, for skid marks and tyre noise. */
  slip: number;
  /** Speed along the cart's nose; negative in reverse. */
  forward: number;
  /** Impact strength of this step, for sparks and sound. */
  hit: number;
}

export function placeOnGrid(track: Track, slot: number): Cart {
  const g = gridSlot(track, slot);
  return {
    x: g.x, y: g.y, vx: 0, vy: 0, angle: g.angle, spin: 0,
    sample: Math.round(g.s / track.step) % track.samples.length,
    grass: false, slip: 0, forward: 0, hit: 0,
  };
}

export function stepCart(cart: Cart, input: Controls, track: Track, dt: number): void {
  cart.grass = onGrass(track, cart.x, cart.y);
  const fx = Math.cos(cart.angle);
  const fy = Math.sin(cart.angle);
  let forward = cart.vx * fx + cart.vy * fy;
  let side = -cart.vx * fy + cart.vy * fx;

  const top = cart.grass ? TOP_SPEED * 0.45 : TOP_SPEED;
  if (input.throttle > 0) {
    const power = forward < 0 ? BRAKE : ACCEL * Math.max(0, 1 - forward / top);
    forward += input.throttle * power * dt;
  }
  if (input.brake > 0) {
    if (forward > 4) forward = Math.max(0, forward - input.brake * BRAKE * dt);
    else if (forward > -REVERSE_SPEED) forward -= input.brake * ACCEL * 0.7 * dt;
  }
  if (input.throttle === 0 && input.brake === 0) {
    forward -= Math.sign(forward) * Math.min(Math.abs(forward), COAST * dt);
  }
  if (cart.grass && forward > top) forward -= (forward - top) * 4 * dt;

  // Tyres let go when they slide fast, which gives a controllable drift.
  const sliding = Math.abs(side) > 48;
  const grip = cart.grass ? 3 : sliding ? 4.2 : 7.5;
  side *= Math.exp(-grip * dt);

  const bite = Math.min(1, Math.abs(forward) / 55) * (1 - 0.22 * Math.min(1, Math.abs(forward) / TOP_SPEED));
  const targetSpin = input.steer * TURN_RATE * bite * Math.sign(forward);
  cart.spin += (targetSpin - cart.spin) * (1 - Math.exp(-13 * dt));
  cart.angle += cart.spin * dt;

  cart.vx = fx * forward - fy * side;
  cart.vy = fy * forward + fx * side;
  cart.x += cart.vx * dt;
  cart.y += cart.vy * dt;
  cart.forward = forward;
  cart.slip = Math.abs(side);

  for (const o of track.obstacles) hitCircle(cart, o.x, o.y, o.r);
  hitFence(cart);
  cart.sample = locate(track, cart.x, cart.y, cart.sample);
}
