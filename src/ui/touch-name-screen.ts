import { WORLD_H, WORLD_W } from '../core/world';
import { NAME_LENGTH, type NameEditor } from '../names/name-editor';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawButton, type Button } from './buttons';
import { drawLetterBox } from './letter-box';
import { DIM, GOLD, INK } from './theme';

const LEFT = 62;
const BOX = 90;
const GAP = 20;

export const NAME_OK: Button = { x: 430, y: 112, w: 150, h: 60, label: 'OK' };
export const NAME_CLEAR: Button = { x: 430, y: 192, w: 150, h: 60, label: 'CLEAR' };

export const letterBox = (i: number) => ({ x: LEFT + i * (BOX + GAP), y: 142, w: BOX, h: 80 });

export const arrowButton = (i: number, direction: 1 | -1): Button => ({
  x: LEFT + i * (BOX + GAP), y: direction > 0 ? 74 : 230, w: BOX, h: 60, label: direction > 0 ? '↑' : '↓',
});

export function drawTouchNameScreen(r: SpriteBatch, editor: NameEditor): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.7);
  r.text('YOUR NAME', WORLD_W / 2, 20, GOLD, 4, 'center', [120, 40, 40]);
  for (let i = 0; i < NAME_LENGTH; i++) {
    drawButton(r, arrowButton(i, 1));
    drawButton(r, arrowButton(i, -1));
    drawLetterBox(r, letterBox(i), editor.letters[i], 7, i === editor.position);
  }
  drawButton(r, NAME_OK);
  drawButton(r, NAME_CLEAR);
  r.text('HOLD AN ARROW TO GO FASTER. LEAVE IT EMPTY TO RACE AS P1.', WORLD_W / 2, 322, DIM, 1, 'center');
}
