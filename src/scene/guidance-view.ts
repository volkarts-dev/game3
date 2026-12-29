import { textWidth } from '../art/font';
import { BOUNDS } from '../core/world';
import { RESCUE_AFTER } from '../race/guidance';
import { nextGate } from '../race/laps';
import type { Race, Racer } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { ALERT, blink, INK, PAPER } from '../ui/theme';

/** Only people get directions; a lost computer driver sorts itself out. */
export const needsHelp = (r: Racer) => r.guidance !== 'ok' && !r.skill;

/** Chevrons running along the track in the right direction, starting at the lost cart. */
export function drawGuideArrows(r: SpriteBatch, race: Race, racer: Racer, time: number): void {
  if (racer.guidance !== 'wrong-way') return;
  const { samples, step } = race.track;
  const flow = (time * 45) % 18;
  for (let k = 0; k < 6; k++) {
    const s = 12 + k * 18 + flow;
    const p = samples[(racer.cart.sample + Math.round(s / step)) % samples.length];
    const angle = Math.atan2(p.ty, p.tx);
    const alpha = Math.min(1, (120 - s) / 50);
    r.sprite('chevron', Math.round(p.x) + 1, Math.round(p.y) + 1, angle, 1.6, INK, alpha);
    r.sprite('chevron', Math.round(p.x), Math.round(p.y), angle, 1.6, k % 2 ? PAPER : ALERT, alpha);
  }
}

/** Speech bubble over a cart that is lost. */
export function drawGuideBubble(r: SpriteBatch, race: Race, racer: Racer, time: number): void {
  const { cart } = racer;
  const wrong = racer.guidance === 'wrong-way';
  const text = wrong ? 'WRONG WAY!' : `MISSED PART ${Math.max(1, Math.ceil(RESCUE_AFTER - racer.missedFor))}`;
  const w = textWidth(text) + 24;
  const x = Math.round(Math.max(BOUNDS.x0 + w / 2, Math.min(BOUNDS.x1 - w / 2, cart.x)));
  const y = Math.round(cart.y) - 36 < BOUNDS.y0 + 2 ? Math.round(cart.y) + 18 : Math.round(cart.y) - 36;
  const on = blink(time);
  const back = on ? ALERT : PAPER;
  const ink = on ? PAPER : ALERT;
  r.rect(x - w / 2 - 1, y - 1, w + 2, 15, INK);
  r.rect(x - w / 2, y, w, 13, back);
  r.text(text, x - w / 2 + 4, y + 3, ink);
  // Small compass that points where to go.
  const n = race.track.samples.length;
  const p = race.track.samples[(cart.sample + 12) % n];
  const gate = nextGate(race, racer);
  const angle = wrong ? Math.atan2(p.ty, p.tx) : Math.atan2(gate.y - cart.y, gate.x - cart.x);
  r.sprite('chevron', x + w / 2 - 9, y + 6.5, angle, 0.8, ink);
}
