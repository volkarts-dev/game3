import { WORLD_H, WORLD_W } from '../core/world';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawCartStack } from '../scene/cart-view';
import { drawButton, NAME } from './buttons';
import { blink, GOLD, INK, PAPER } from './theme';

/** Title screen on a phone: one player, no keys to explain. */
export function drawTouchLobby(r: SpriteBatch, name: string, time: number): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.5);
  r.text('BACKYARD RC', WORLD_W / 2, 36 + Math.round(Math.sin(time * 2) * 2), GOLD, 6, 'center', [120, 40, 40]);
  drawCartStack(r, 0, WORLD_W / 2, 182, time * 1.2, 4);
  r.text('TAP TO PLAY', WORLD_W / 2, 248, blink(time, 1.2) ? PAPER : GOLD, 3, 'center', INK);
  drawButton(r, NAME, name || NAME.label);
  r.text('DRAG YOUR THUMB WHERE THE CART SHOULD GO', WORLD_W / 2, 304, GOLD, 2, 'center', INK);
}
