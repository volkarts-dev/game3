import { BOUNDS, gridSlot, locate, onGrass, type Track } from './track';

export interface Controls {
  /** 0..1 */
  throttle: number;
  /** 0..1, brakes first and then reverses. */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
}

export const IDLE: Controls = { throttle: 0, brake: 0, steer: 0 };

export const CART_RADIUS = 8;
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

  for (const o of track.level.obstacles) hitCircle(cart, o.x, o.y, o.r);
  hitFence(cart);
  cart.sample = locate(track, cart.x, cart.y, cart.sample);
}

function hitCircle(cart: Cart, x: number, y: number, r: number): void {
  const dx = cart.x - x;
  const dy = cart.y - y;
  const d = Math.hypot(dx, dy) || 0.001;
  const overlap = r + CART_RADIUS - d;
  if (overlap <= 0) return;
  cart.x += (dx / d) * overlap;
  cart.y += (dy / d) * overlap;
  bounce(cart, dx / d, dy / d, 0.45);
}

function hitFence(cart: Cart): void {
  const r = CART_RADIUS - 1;
  if (cart.x < BOUNDS.x0 + r) { cart.x = BOUNDS.x0 + r; bounce(cart, 1, 0, 0.35); }
  if (cart.x > BOUNDS.x1 - r) { cart.x = BOUNDS.x1 - r; bounce(cart, -1, 0, 0.35); }
  if (cart.y < BOUNDS.y0 + r) { cart.y = BOUNDS.y0 + r; bounce(cart, 0, 1, 0.35); }
  if (cart.y > BOUNDS.y1 - r) { cart.y = BOUNDS.y1 - r; bounce(cart, 0, -1, 0.35); }
}

function bounce(cart: Cart, nx: number, ny: number, restitution: number): void {
  const into = cart.vx * nx + cart.vy * ny;
  if (into >= 0) return;
  cart.vx -= (1 + restitution) * into * nx;
  cart.vy -= (1 + restitution) * into * ny;
  cart.hit = Math.max(cart.hit, -into);
}

export function collideCarts(a: Cart, b: Cart): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const overlap = CART_RADIUS * 2 - d;
  if (overlap <= 0) return;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * overlap / 2;
  a.y -= ny * overlap / 2;
  b.x += nx * overlap / 2;
  b.y += ny * overlap / 2;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const impulse = closing * 0.8;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  // A hit away from the centre line of a cart turns it a little.
  const twist = (c: Cart, sign: number) => {
    const side = -Math.sin(c.angle) * nx + Math.cos(c.angle) * ny;
    const along = Math.cos(c.angle) * nx + Math.sin(c.angle) * ny;
    c.spin += sign * side * along * closing * 0.05;
  };
  twist(a, -1);
  twist(b, 1);
  a.hit = Math.max(a.hit, closing);
  b.hit = Math.max(b.hit, closing);
}
