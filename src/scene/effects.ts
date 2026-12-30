import { PLAYER_COLORS, type RGB } from '../art/palette';
import type { Cart } from '../race/cart';
import type { Race, Racer } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { STYLE } from '../style';
import type { Track } from '../track/types';
import { GOLD, PAPER } from '../ui/theme';
import type { Particles } from './particles';

const jitter = (n: number) => (Math.random() - 0.5) * n;

/** Add this frame's smoke, dust, sparks and water. New skid marks go into the batch. */
export function raceEffects(r: SpriteBatch, particles: Particles, race: Race, dt: number, time: number): void {
  for (const { cart, launch } of race.racers) {
    if (launch.push > 0 && race.time > 0) flames(particles, cart, dt);
    tyreMarks(r, particles, cart, dt);
    sparks(particles, cart);
  }
  sprinklers(particles, race.track, dt, time);
}

function tyreMarks(r: SpriteBatch, particles: Particles, cart: Cart, dt: number): void {
  const c = Math.cos(cart.angle);
  const s = Math.sin(cart.angle);
  const speed = Math.hypot(cart.vx, cart.vy);
  const sliding = cart.slip > 42;
  if (speed <= 25 || !(sliding || cart.grass)) return;
  for (const side of [-5, 5]) {
    const x = cart.x - c * 6 - s * side;
    const y = cart.y - s * 6 + c * side;
    r.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, cart.grass ? STYLE.ground.mark : [22, 22, 28], cart.grass ? 0.12 : 0.3);
    if (Math.random() < dt * (sliding ? 26 : 14)) {
      particles.spawn({
        x, y, vx: jitter(24) - cart.vx * 0.1, vy: jitter(24) - cart.vy * 0.1,
        color: cart.grass ? STYLE.ground.dust : [214, 216, 224], alpha: 0.45, life: 0.35 + Math.random() * 0.3, size: 0.8,
      });
    }
  }
}

/** Fire from the back of a cart with a kick start. */
function flames(particles: Particles, cart: Cart, dt: number): void {
  const c = Math.cos(cart.angle);
  const s = Math.sin(cart.angle);
  for (let i = 0; i < dt * 240; i++) {
    const back = 60 + Math.random() * 90;
    particles.spawn({
      x: cart.x - c * 11 + jitter(6), y: cart.y - s * 11 + jitter(6), vx: -c * back + jitter(50), vy: -s * back + jitter(50),
      color: [[255, 240, 150], [255, 170, 50], [240, 80, 40]][i % 3] as RGB, size: 0.9, alpha: 0.95, life: 0.2 + Math.random() * 0.25,
    });
  }
}

function sparks(particles: Particles, cart: Cart): void {
  if (cart.hit <= 35) return;
  for (let i = 0; i < Math.min(12, cart.hit / 12); i++) {
    particles.spawn({ x: cart.x + jitter(10), y: cart.y + jitter(10), vx: jitter(180), vy: jitter(180), color: [255, 226, 120], sprite: 'drop', size: 0.67, alpha: 1, life: 0.3 });
  }
}

function sprinklers(particles: Particles, track: Track, dt: number, time: number): void {
  for (const o of track.obstacles) {
    if (o.kind !== 'sprinkler') continue;
    for (const arm of [0, Math.PI]) {
      if (Math.random() > dt * 70) continue;
      const a = time * 1.6 + arm;
      const reach = 45 + Math.random() * 35;
      particles.spawn({ x: o.x, y: o.y - 3, vx: Math.cos(a) * reach, vy: Math.sin(a) * reach, color: [190, 232, 255], sprite: 'drop', size: 0.67, alpha: 0.8, life: 0.7, drag: 0.6 });
    }
  }
}

export function confetti(particles: Particles, racer: Racer): void {
  const c = PLAYER_COLORS[racer.player];
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 130;
    particles.spawn({ x: racer.cart.x, y: racer.cart.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: [c.main, c.light, PAPER, GOLD][i % 4], sprite: 'drop', size: 1, alpha: 1, life: 0.8 + Math.random() * 0.7, drag: 2 });
  }
}
