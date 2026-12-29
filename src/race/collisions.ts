import { BOUNDS } from '../core/world';
import type { Cart } from './cart';

export const CART_RADIUS = 8;

function bounce(cart: Cart, nx: number, ny: number, restitution: number): void {
  const into = cart.vx * nx + cart.vy * ny;
  if (into >= 0) return;
  cart.vx -= (1 + restitution) * into * nx;
  cart.vy -= (1 + restitution) * into * ny;
  cart.hit = Math.max(cart.hit, -into);
}

export function hitCircle(cart: Cart, x: number, y: number, r: number): void {
  const dx = cart.x - x;
  const dy = cart.y - y;
  const d = Math.hypot(dx, dy) || 0.001;
  const overlap = r + CART_RADIUS - d;
  if (overlap <= 0) return;
  cart.x += (dx / d) * overlap;
  cart.y += (dy / d) * overlap;
  bounce(cart, dx / d, dy / d, 0.45);
}

export function hitFence(cart: Cart): void {
  const r = CART_RADIUS - 1;
  if (cart.x < BOUNDS.x0 + r) { cart.x = BOUNDS.x0 + r; bounce(cart, 1, 0, 0.35); }
  if (cart.x > BOUNDS.x1 - r) { cart.x = BOUNDS.x1 - r; bounce(cart, -1, 0, 0.35); }
  if (cart.y < BOUNDS.y0 + r) { cart.y = BOUNDS.y0 + r; bounce(cart, 0, 1, 0.35); }
  if (cart.y > BOUNDS.y1 - r) { cart.y = BOUNDS.y1 - r; bounce(cart, 0, -1, 0.35); }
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
