import { WORLD_H, WORLD_W } from '../core/world';
import { NAME_LENGTH, type NameEditor } from '../names/name-editor';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawButton, type Button } from './buttons';
import { drawLetterBox } from './letter-box';
import { drawNameCards, type NameCard } from './name-cards';
import { formatTime, GOLD, INK, PAPER, place } from './theme';
import { drawHeading } from './title';

const LEFT = 62;
const BOX = 90;
const GAP = 20;

export const NAME_OK: Button = { x: 430, y: 150, w: 150, h: 54, label: 'OK' };
export const NAME_CLEAR: Button = { x: 430, y: 214, w: 150, h: 54, label: 'CLEAR' };
export const NAME_CANCEL: Button = { x: 430, y: 278, w: 150, h: 54, label: 'CANCEL' };

export const letterBox = (i: number) => ({ x: LEFT + i * (BOX + GAP), y: 210, w: BOX, h: 62 });

export const arrowButton = (i: number, direction: 1 | -1): Button => ({
  x: LEFT + i * (BOX + GAP), y: direction > 0 ? 150 : 278, w: BOX, h: 54, label: direction > 0 ? '↑' : '↓',
});

/** Name entry for the player on the touch screen. Players on other devices get their cards above it. */
export function drawTouchNameScreen(r: SpriteBatch, editor: NameEditor, mine: NameCard, others: NameCard[], time: number): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.8);
  const result = `${place(mine.place)} WITH ${formatTime(mine.time)}`;
  if (others.length > 0) {
    r.text(`TOP TEN! ${result}`, WORLD_W / 2, 10, GOLD, 2, 'center');
    drawNameCards(r, others, 34, time);
  } else {
    drawHeading(r, 'TOP TEN!', WORLD_W / 2, 28, 6);
    r.text(result, WORLD_W / 2, 98, PAPER, 3, 'center');
  }
  for (let i = 0; i < NAME_LENGTH; i++) {
    drawButton(r, arrowButton(i, 1));
    drawButton(r, arrowButton(i, -1));
    drawLetterBox(r, letterBox(i), editor.letters[i], 6, i === editor.position);
  }
  for (const b of [NAME_OK, NAME_CLEAR, NAME_CANCEL]) drawButton(r, b);
}
