import { mod } from '../core/math';
import { random } from '../core/random';
import { TOP_SPEED } from './cart';
import { IDLE, type Controls } from './controls';
import { HeadingDriver } from './steer-towards';
import type { Race, Racer, Skill } from './types';

// Tuned so that after five laps on any track the last of them is at most ten seconds behind the first.
export const PRO: Skill = {
  driver: 'ZOE', level: 'PRO', topSpeed: 0.93, cornering: 370, racingLine: 0.6, wander: 0, reaction: 0.12, slipEvery: 22,
};
export const CLUB: Skill = {
  driver: 'MAX', level: 'CLUB', topSpeed: 0.905, cornering: 338, racingLine: 0.45, wander: 4, reaction: 0.3, slipEvery: 14,
};
export const ROOKIE: Skill = {
  driver: 'BOB', level: 'ROOKIE', topSpeed: 0.875, cornering: 312, racingLine: 0.25, wander: 6, reaction: 0.45, slipEvery: 10,
};

/** The computer drivers that fill up a grid with this many free places: always as mixed as possible. */
export function fillGrid(free: number): Skill[] {
  return [[], [CLUB], [PRO, ROOKIE], [PRO, CLUB, ROOKIE]][free] ?? [PRO, CLUB, ROOKIE, CLUB];
}

const SLIP_TIME = 0.6;
/** How close another cart may be ahead before a driver pulls out to pass it. */
const PASS_DISTANCE = 48;
const PASS_WIDTH = 15;

/** Drives a cart the way its skill allows, through the same pedals and steering as a player. */
export class AiDriver {
  private heading = new HeadingDriver();
  private rand: () => number;
  private offset = 0;
  private phase: number;
  private nextSlip: number;
  private slipping = 0;
  private slipSide = 1;

  constructor(private skill: Skill, seed: number) {
    this.rand = random(seed);
    this.phase = this.rand() * 10;
    this.nextSlip = this.slipDelay();
  }

  private slipDelay(): number {
    return this.skill.slipEvery * (0.6 + this.rand() * 0.8);
  }

  controls(race: Race, racer: Racer, dt: number): Controls {
    const { skill } = this;
    const { cart } = racer;
    if (race.time < skill.reaction) return IDLE;
    this.updateSlip(dt);

    const { samples, step, level } = race.track;
    const ahead = (distance: number) => samples[mod(cart.sample + Math.round(distance / step), samples.length)];
    const speed = Math.max(0, cart.forward);
    const edge = level.halfWidth - 10;

    // Keep to the inside of the bend that is coming up, as far as this driver knows to.
    const bend = ahead(30 + speed * 0.2).curvature;
    const inside = Math.max(-1, Math.min(1, bend * 70)) * edge * skill.racingLine;
    const wander = Math.sin(race.time * 0.9 + this.phase) * skill.wander;
    const passing = this.passingSide(race, racer);
    let wanted = passing === 0 ? inside + wander : this.offset + passing * 20;
    if (this.slipping > 0) wanted = this.slipSide * (level.halfWidth + 10);
    else wanted = Math.max(-edge, Math.min(edge, wanted));
    this.offset += (wanted - this.offset) * (1 - Math.exp(-4 * dt));

    const p = ahead(22 + speed * 0.17);
    const x = p.x - p.ty * this.offset - cart.x;
    const y = p.y + p.tx * this.offset - cart.y;

    const limit = this.speedLimit(race, racer, speed);
    const power = Math.max(0, Math.min(1, (limit - speed) / 12));
    const out = this.heading.controls(cart, { angle: Math.atan2(y, x), power }, dt);
    if (out.brake === 0 && speed > limit + 14) return { ...out, brake: 0.6 };
    return out;
  }

  /** Now and then every driver runs wide for a moment; the better, the less often. */
  private updateSlip(dt: number): void {
    this.slipping = Math.max(0, this.slipping - dt);
    this.nextSlip -= dt;
    if (this.nextSlip > 0) return;
    this.nextSlip = this.slipDelay();
    this.slipping = SLIP_TIME;
    this.slipSide = this.rand() < 0.5 ? -1 : 1;
  }

  /** The fastest speed this driver dares, looking far enough ahead to brake in time. */
  private speedLimit(race: Race, { cart }: Racer, speed: number): number {
    const { samples, step } = race.track;
    let sharpest = 0;
    for (let d = 0; d < 20 + speed * 0.35; d += 8) {
      const s = samples[mod(cart.sample + Math.round(d / step), samples.length)];
      sharpest = Math.max(sharpest, Math.abs(s.curvature));
    }
    const corner = sharpest > 0 ? Math.sqrt(this.skill.cornering / sharpest) : Infinity;
    return Math.min(TOP_SPEED * this.skill.topSpeed, corner);
  }

  /** -1 or 1 to pull out left or right around a slower cart ahead, 0 when the way is clear. */
  private passingSide(race: Race, me: Racer): number {
    const { cart } = me;
    const c = Math.cos(cart.angle);
    const s = Math.sin(cart.angle);
    for (const other of race.racers) {
      if (other === me || other.finishTime !== null || other.ghost > 0) continue;
      const dx = other.cart.x - cart.x;
      const dy = other.cart.y - cart.y;
      const along = dx * c + dy * s;
      const side = -dx * s + dy * c;
      if (along <= 0 || along > PASS_DISTANCE || Math.abs(side) > PASS_WIDTH) continue;
      const theirSpeed = other.cart.vx * c + other.cart.vy * s;
      if (theirSpeed > cart.forward + 10) continue;
      return side > 0 ? -1 : 1;
    }
    return 0;
  }
}
