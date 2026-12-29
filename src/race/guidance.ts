import { mod } from '../core/math';
import { pastLastGate } from './laps';
import type { Race, Racer } from './types';

/** Seconds off the course (gates skipped) before the cart is put back on the track. */
export const RESCUE_AFTER = 3;

const WRONG_WAY_AFTER = 0.4;

export function guide(race: Race, r: Racer, dt: number): void {
  const { cart } = r;
  const p = race.track.samples[cart.sample];
  const facing = Math.cos(cart.angle) * p.tx + Math.sin(cart.angle) * p.ty;
  const moving = cart.vx * p.tx + cart.vy * p.ty;
  const past = pastLastGate(race, r);

  // Backing out of a tyre stack with the nose the right way round is not wrong-way driving.
  const backwards = facing < -0.3 && moving < 10;
  if (backwards) r.wrongFor += dt;
  else if (facing > 0 || moving > 20) r.wrongFor = 0;

  const missed = past > 2 * race.track.gateLength;
  r.missedFor = missed ? r.missedFor + dt : 0;
  if (r.missedFor > RESCUE_AFTER) {
    rescue(race, r);
    return;
  }

  const was = r.guidance;
  r.guidance = r.wrongFor > WRONG_WAY_AFTER ? 'wrong-way' : missed ? 'missed-gate' : 'ok';
  if (r.guidance !== 'ok' && was === 'ok') race.events.push({ type: 'wrong-way', racer: r });
}

function rescue(race: Race, r: Racer): void {
  const { samples, gateLength, step } = race.track;
  const i = mod(Math.round(((r.gates - 1) * gateLength) / step) + 4, samples.length);
  const p = samples[i];
  Object.assign(r.cart, {
    x: p.x, y: p.y, vx: 0, vy: 0, spin: 0, forward: 0, slip: 0,
    angle: Math.atan2(p.ty, p.tx), sample: i,
  });
  r.guidance = 'ok';
  r.wrongFor = 0;
  r.missedFor = 0;
  r.ghost = 2;
  race.events.push({ type: 'rescue', racer: r });
}
