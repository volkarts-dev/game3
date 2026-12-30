import { CART_LAYERS } from '../art/cart-layers';
import { PLAYER_COLORS } from '../art/palette';
import type { Cart } from '../race/cart';
import type { SpriteBatch } from '../render/sprite-batch';
import { STYLE } from '../style';
import { INK } from '../ui/theme';

const ANGLE_STEPS = 64;
/** Seconds that one side of the roof lights stays lit; slow enough to be safe to look at. */
const FLASH = 0.35;

/** Which half of a cart's roof lights is lit. The carts flash out of step. */
const litSide = (player: number, time: number) => Math.floor(time / FLASH + player * 0.5) % 2;

/** A cart is a stack of flat slices, each one pixel higher than the last. */
export function drawCartStack(r: SpriteBatch, player: number, x: number, y: number, angle: number, scale: number, time: number): void {
  const a = Math.round((angle / (Math.PI * 2)) * ANGLE_STEPS) * ((Math.PI * 2) / ANGLE_STEPS);
  for (let l = 0; l < CART_LAYERS; l++) {
    for (let k = 0; k < scale; k++) r.sprite(`cart:${player}:${l}`, x, y - l * scale - k, a, scale);
  }
  if (!STYLE.police) return;
  for (let k = 0; k < scale; k++) r.sprite(`lights:${litSide(player, time)}`, x, y - CART_LAYERS * scale - k, a, scale);
}

/** The glow of the roof lights on the road around a cart. */
export function drawCartGlow(r: SpriteBatch, cart: Cart, player: number, time: number): void {
  if (!STYLE.police) return;
  const lit = litSide(player, time);
  const side = lit === 0 ? -5 : 5;
  const x = Math.round(cart.x - Math.sin(cart.angle) * side);
  const y = Math.round(cart.y + Math.cos(cart.angle) * side);
  for (const size of [3, 5]) r.sprite('puff', x, y, 0, size, lit === 0 ? [255, 60, 60] : [70, 140, 255], 0.13);
}

export function drawCart(r: SpriteBatch, cart: Cart, player: number, time: number): void {
  const x = Math.round(cart.x);
  const y = Math.round(cart.y);
  drawCartStack(r, player, x, y, cart.angle, 1, time);
  // The antenna bends against the direction of travel.
  const ax = x - Math.cos(cart.angle) * 7;
  const ay = y - Math.sin(cart.angle) * 7 - CART_LAYERS;
  for (let i = 0; i < 9; i++) {
    const bend = (i / 9) ** 2;
    r.rect(Math.round(ax - cart.vx * 0.022 * bend), Math.round(ay - i - cart.vy * 0.01 * bend), 1, 1, i > 6 ? PLAYER_COLORS[player].light : INK);
  }
}
