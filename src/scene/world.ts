import type { Race } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { blink } from '../ui/theme';
import { drawCart, drawCartGlow } from './cart-view';
import { drawGuideArrows, needsHelp } from './guidance-view';
import type { Particles } from './particles';

/** Everything that moves on the track. */
export function drawWorld(r: SpriteBatch, particles: Particles, race: Race, time: number): void {
  for (const { cart, player } of race.racers) drawCartGlow(r, cart, player, time);
  for (const { cart } of race.racers) {
    r.sprite('shadow', Math.round(cart.x) + 2, Math.round(cart.y) + 2, cart.angle, 1, [0, 0, 0], 0.35);
  }
  for (const racer of race.racers) if (needsHelp(racer)) drawGuideArrows(r, race, racer, time);
  for (const racer of [...race.racers].sort((a, b) => a.cart.y - b.cart.y)) {
    if (racer.ghost > 0 && !blink(racer.ghost, 0.2)) continue;
    drawCart(r, racer.cart, racer.player, time);
  }
  particles.draw(r);
}
