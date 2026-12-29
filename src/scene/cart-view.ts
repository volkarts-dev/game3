import { CART_LAYERS } from '../art/cart-layers';
import { PLAYER_COLORS } from '../art/palette';
import type { Cart } from '../race/cart';
import type { SpriteBatch } from '../render/sprite-batch';
import { INK } from '../ui/theme';

const ANGLE_STEPS = 64;

/** A cart is a stack of flat slices, each one pixel higher than the last. */
export function drawCartStack(r: SpriteBatch, player: number, x: number, y: number, angle: number, scale: number): void {
  const a = Math.round((angle / (Math.PI * 2)) * ANGLE_STEPS) * ((Math.PI * 2) / ANGLE_STEPS);
  for (let l = 0; l < CART_LAYERS; l++) {
    for (let k = 0; k < scale; k++) r.sprite(`cart:${player}:${l}`, x, y - l * scale - k, a, scale);
  }
}

export function drawCart(r: SpriteBatch, cart: Cart, player: number): void {
  const x = Math.round(cart.x);
  const y = Math.round(cart.y);
  drawCartStack(r, player, x, y, cart.angle, 1);
  // The antenna bends against the direction of travel.
  const ax = x - Math.cos(cart.angle) * 7;
  const ay = y - Math.sin(cart.angle) * 7 - CART_LAYERS;
  for (let i = 0; i < 9; i++) {
    const bend = (i / 9) ** 2;
    r.rect(Math.round(ax - cart.vx * 0.022 * bend), Math.round(ay - i - cart.vy * 0.01 * bend), 1, 1, i > 6 ? PLAYER_COLORS[player].light : INK);
  }
}
