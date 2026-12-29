import { PLAYER_COLORS } from '../art/palette';
import { WORLD_H, WORLD_W } from '../core/world';
import { isPad } from '../input/gamepad';
import { deviceLabel } from '../input/input';
import { hasLetterKeys, KEY_LAYOUTS } from '../input/keyboard';
import { NAME_LENGTH, OK, type NameEditor } from '../names/name-editor';
import type { SpriteBatch } from '../render/sprite-batch';
import { fillGrid } from '../race/difficulty';
import { drawCartStack } from '../scene/cart-view';
import { drawLetterBox } from './letter-box';
import { blink, DIM, GOLD, INK, PANEL, PAPER } from './theme';

export interface LobbyPlayer {
  device: string;
  name: string;
  /** Set while this player enters a name. */
  editor?: NameEditor;
  /** The letters of the keyboard go to this player's editor. */
  typing: boolean;
}

export interface LobbyState {
  players: LobbyPlayer[];
  laps: number;
  pads: number;
  muted: boolean;
}

/** Width of one input device in the row of key and gamepad pictures. */
const CELL = 124;
const ROW_LEFT = (WORLD_W - CELL * 5) / 2;

export function drawLobby(r: SpriteBatch, { players, laps, pads, muted }: LobbyState, time: number): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.62);
  r.text('BACKYARD RC', WORLD_W / 2, 26 + Math.round(Math.sin(time * 2) * 2), GOLD, 6, 'center', [120, 40, 40]);

  playerCards(r, players, time);
  keyCaps(r, players.map((p) => p.device));
  gamepad(r, pads);

  r.text(`P1 STEERS LAPS  ← ${laps} →`, WORLD_W / 2, 280, players.length ? PAPER : DIM, 1, 'center');
  if (players.length === 0) r.text('1-4 PLAYERS ON ONE SCREEN', WORLD_W / 2, 300, GOLD, 2, 'center', INK);
  else if (blink(time, 1)) {
    r.text('ENTER / START: TRACKS', WORLD_W / 2, 300, GOLD, 2, 'center', INK);
  }
  r.text(`ACCELERATE: JOIN, AGAIN TO SET A NAME   BRAKE: LEAVE   M: SOUND ${muted ? 'OFF' : 'ON'}`, WORLD_W / 2, 334, DIM, 1, 'center');
}

function playerCards(r: SpriteBatch, players: LobbyPlayer[], time: number): void {
  const w = 140;
  const left = (WORLD_W - w * 4 - 30) / 2;
  const cpus = fillGrid(4 - players.length);
  for (let i = 0; i < 4; i++) {
    const x = left + i * (w + 10);
    const player = players[i];
    const color = PLAYER_COLORS[i];
    r.rect(x - 1, 99, w + 2, 106, player ? color.main : INK);
    r.rect(x, 100, w, 104, PANEL);
    r.text(`P${i + 1}`, x + 6, 106, player ? color.light : DIM);
    if (player) {
      if (player.editor) nameBoxes(r, player.editor, x, !hasLetterKeys(player.device) && blink(time, 0.7));
      else drawCartStack(r, i, x + w / 2, 152, time * 1.2 + i, 3);
      if (!player.editor) r.text(player.name || 'NO NAME', x + w - 6, 106, player.name ? PAPER : DIM, 1, 'right');
      r.text(cardLabel(player), x + w / 2, 190, PAPER, 1, 'center');
      continue;
    }
    const cpu = cpus[i - players.length];
    r.text(`OR ${cpu.driver}: ${cpu.level}`, x + w / 2, 190, DIM, 1, 'center');
    if (i === players.length && blink(time, 1.2)) {
      r.text('PRESS', x + w / 2, 138, PAPER, 1, 'center');
      r.text('ACCELERATE', x + w / 2, 150, PAPER, 1, 'center');
      r.text('TO JOIN', x + w / 2, 162, PAPER, 1, 'center');
    }
  }
}

/** The line at the bottom of a card: the player's device, or what to press while entering a name. */
function cardLabel({ device, editor, typing }: LobbyPlayer): string {
  if (editor?.position === OK) {
    const caps = KEY_LAYOUTS.find((k) => k.id === device)?.caps;
    const [accept, cancel] = isPad(device) || !caps ? ['A', 'B'] : [caps[0], caps[2]];
    return `${accept}: OK   ${cancel}: CANCEL`;
  }
  return typing ? 'TYPE, THEN ENTER' : deviceLabel(device);
}

/** Three letters and OK, side by side in a player's card. */
function nameBoxes(r: SpriteBatch, editor: NameEditor, x: number, arrows: boolean): void {
  r.text('NAME', x + 134, 106, GOLD, 1, 'right');
  for (let i = 0; i <= NAME_LENGTH; i++) {
    const box = { x: x + 8 + i * 32, y: 134, w: 28, h: 34 };
    const active = i === editor.position;
    if (i === OK) drawLetterBox(r, box, 'OK', 2, active);
    else drawLetterBox(r, box, editor.letters[i], 3, active);
    if (!active || i === OK || !arrows) continue;
    r.text('↑', box.x + box.w / 2, box.y - 12, GOLD, 1, 'center');
    r.text('↓', box.x + box.w / 2, box.y + box.h + 5, GOLD, 1, 'center');
  }
}

function keyCaps(r: SpriteBatch, players: string[]): void {
  KEY_LAYOUTS.forEach((k, i) => {
    const slot = players.indexOf(k.id);
    const color = slot >= 0 ? PLAYER_COLORS[slot].main : DIM;
    const x = ROW_LEFT + CELL * i + CELL / 2;
    const cap = (label: string, dx: number, dy: number) => {
      r.rect(x + dx - 7, 220 + dy, 14, 14, INK);
      r.rect(x + dx - 6, 221 + dy, 12, 10, color);
      r.text(label, x + dx, 222 + dy, INK, 1, 'center');
    };
    cap(k.caps[0], 0, 0);
    cap(k.caps[1], -15, 15);
    cap(k.caps[2], 0, 15);
    cap(k.caps[3], 15, 15);
    r.text(k.label, x, 256, slot >= 0 ? PAPER : DIM, 1, 'center');
  });
}

function gamepad(r: SpriteBatch, pads: number): void {
  const px = ROW_LEFT + CELL * 4 + CELL / 2;
  r.rect(px - 24, 222, 48, 18, pads ? PAPER : DIM);
  r.rect(px - 24, 238, 12, 8, pads ? PAPER : DIM);
  r.rect(px + 12, 238, 12, 8, pads ? PAPER : DIM);
  r.rect(px - 17, 226, 3, 9, INK);
  r.rect(px - 20, 229, 9, 3, INK);
  r.rect(px + 12, 230, 4, 4, INK);
  r.rect(px + 17, 226, 4, 4, INK);
  r.text(pads ? `${pads} GAMEPAD${pads > 1 ? 'S' : ''}` : 'GAMEPAD: PRESS A', px, 256, pads ? PAPER : DIM, 1, 'center');
}
