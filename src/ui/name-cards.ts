import { PLAYER_COLORS } from '../art/palette';
import { isPad } from '../input/gamepad';
import { deviceLabel } from '../input/input';
import { hasLetterKeys, KEY_LAYOUTS } from '../input/keyboard';
import { NAME_LENGTH, OK, type NameEditor } from '../names/name-editor';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawLetterBox } from './letter-box';
import { blink, formatTime, GOLD, PANEL, PAPER, place } from './theme';

/** A player who entered the top ten. */
export interface NameCard {
  player: number;
  device: string;
  /** Index in the top ten. */
  place: number;
  time: number;
  name: string;
  /** Set until the player has accepted or cancelled the name. */
  editor?: NameEditor;
  /** The letters of the keyboard go to this player's editor. */
  typing: boolean;
}

const W = 140;
export const NAME_CARD_H = 100;

/** One card per player, side by side, so that everyone can enter their name at the same time. */
export function drawNameCards(r: SpriteBatch, cards: NameCard[], y: number, time: number): void {
  for (const card of cards) {
    const x = 25 + card.player * (W + 10);
    const color = PLAYER_COLORS[card.player];
    r.rect(x - 1, y - 1, W + 2, NAME_CARD_H + 2, color.main);
    r.rect(x, y, W, NAME_CARD_H, PANEL);
    r.text(`P${card.player + 1}`, x + 6, y + 6, color.light);
    if (!card.editor) {
      r.text('TOP TEN', x + W - 6, y + 6, GOLD, 1, 'right');
      r.text(place(card.place), x + W / 2, y + 28, GOLD, 4, 'center');
      r.text(`${card.name} ${formatTime(card.time)}`, x + W / 2, y + 72, PAPER, 2, 'center');
      continue;
    }
    r.text(`${place(card.place)}  ${formatTime(card.time)}`, x + W - 6, y + 6, GOLD, 1, 'right');
    nameBoxes(r, card.editor, x + 8, y + 32, !(card.typing && hasLetterKeys(card.device)) && blink(time, 0.7));
    r.text(hint(card), x + W / 2, y + 86, PAPER, 1, 'center');
  }
}

/** The line at the bottom of a card: what to press, or the player's device. */
function hint({ device, editor, typing }: NameCard): string {
  if (editor?.position === OK) {
    const caps = KEY_LAYOUTS.find((k) => k.id === device)?.caps;
    const [accept, cancel] = isPad(device) || !caps ? ['A', 'B'] : [caps[0], caps[2]];
    return `${accept}: OK   ${cancel}: CANCEL`;
  }
  return typing ? 'TYPE, THEN ENTER' : deviceLabel(device);
}

/** Three letters and OK, side by side. */
function nameBoxes(r: SpriteBatch, editor: NameEditor, x: number, y: number, arrows: boolean): void {
  for (let i = 0; i <= NAME_LENGTH; i++) {
    const box = { x: x + i * 32, y, w: 28, h: 34 };
    const active = i === editor.position;
    if (i === OK) drawLetterBox(r, box, 'OK', 2, active);
    else drawLetterBox(r, box, editor.letters[i], 3, active);
    if (!active || i === OK || !arrows) continue;
    r.text('↑', box.x + box.w / 2, y - 11, GOLD, 1, 'center');
    r.text('↓', box.x + box.w / 2, y + box.h + 5, GOLD, 1, 'center');
  }
}
