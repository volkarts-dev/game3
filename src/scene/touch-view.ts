import { PLAYER_COLORS } from '../art/palette';
import type { Cart } from '../race/cart';
import type { Heading } from '../race/steer-towards';
import type { SpriteBatch } from '../render/sprite-batch';
import { INK, PAPER } from '../ui/theme';

interface Spot { x: number; y: number }

/** Shows the thumb stick, and in front of the cart the direction it is asked to take. */
export function drawTouchDrive(r: SpriteBatch, cart: Cart, player: number, heading: Heading | null, anchor: Spot, thumb: Spot): void {
  r.sprite('puff', anchor.x, anchor.y, 0, 12, INK, 0.25);
  r.sprite('puff', thumb.x, thumb.y, 0, 6, PAPER, 0.4);
  if (!heading) return;
  for (let i = 0; i < 1 + Math.round(heading.power * 2); i++) {
    const reach = 22 + i * 9;
    const x = Math.round(cart.x + Math.cos(heading.angle) * reach);
    const y = Math.round(cart.y + Math.sin(heading.angle) * reach) - 3;
    r.sprite('chevron', x, y + 1, heading.angle, 1, INK, 0.5);
    r.sprite('chevron', x, y, heading.angle, 1, PLAYER_COLORS[player].light, 0.9);
  }
}
