import { WORLD_H, WORLD_W } from '../core/world';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawButton, QUIT, RESUME } from './buttons';
import { GOLD, INK, PAPER } from './theme';

export function drawPause(r: SpriteBatch, reason: string | null, touch: boolean): void {
  r.rect(0, 28, WORLD_W, WORLD_H - 28, INK, 0.6);
  r.text(reason ?? 'PAUSED', WORLD_W / 2, 150, GOLD, reason ? 2 : 5, 'center', INK);
  if (touch) {
    drawButton(r, RESUME);
    drawButton(r, QUIT);
  } else r.text('ENTER / START: GO ON    ESC / SELECT: MENU', WORLD_W / 2, 206, PAPER, 1, 'center', INK);
}
