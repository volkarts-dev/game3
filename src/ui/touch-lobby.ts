import { WORLD_H, WORLD_W } from '../core/world';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawCartStack } from '../scene/cart-view';
import { blink, GOLD, INK, PAPER } from './theme';
import { drawGameTitle, drawMenuTrim } from './title';

/** Title screen on a phone: one player, no keys to explain. */
export function drawTouchLobby(r: SpriteBatch, time: number): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.5);
  drawMenuTrim(r);
  drawGameTitle(r, 36, time);
  drawCartStack(r, 0, WORLD_W / 2, 182, time * 1.2, 4, time);
  r.text('TAP TO PLAY', WORLD_W / 2, 248, blink(time, 1.2) ? PAPER : GOLD, 3, 'center', INK);
  r.text('DRAG YOUR THUMB WHERE THE CART SHOULD GO', WORLD_W / 2, 304, GOLD, 2, 'center', INK);
}
