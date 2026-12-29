import type { SpriteBatch } from '../render/sprite-batch';
import { GOLD, INK, PANEL, PAPER } from './theme';

/** A finger-sized button in world coordinates. */
export interface Button { x: number; y: number; w: number; h: number; label: string }

export interface Spot { x: number; y: number }

export const inside = (b: { x: number; y: number; w: number; h: number }, p: Spot) => (
  p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h
);

export function drawButton(r: SpriteBatch, b: Button, label = b.label): void {
  r.rect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, INK);
  r.rect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, GOLD);
  r.rect(b.x, b.y, b.w, b.h, PANEL);
  r.text(label, b.x + b.w / 2, Math.round(b.y + b.h / 2 - 7), PAPER, 2, 'center');
}

export const NAME: Button = { x: 480, y: 226, w: 130, h: 50, label: 'NAME' };
export const PICKER_BACK: Button = { x: 25, y: 14, w: 100, h: 44, label: 'BACK' };
export const PICKER_DIFFICULTY: Button = { x: 379, y: 14, w: 124, h: 44, label: 'DIFFICULTY' };
export const PICKER_LAPS: Button = { x: 515, y: 14, w: 100, h: 44, label: 'LAPS' };
export const PAUSE: Button = { x: 580, y: 2, w: 56, h: 38, label: 'II' };
export const RESUME: Button = { x: 170, y: 210, w: 140, h: 50, label: 'GO ON' };
export const QUIT: Button = { x: 330, y: 210, w: 140, h: 50, label: 'MENU' };
export const AGAIN: Button = { x: 170, y: 292, w: 140, h: 48, label: 'AGAIN' };
export const TRACKS: Button = { x: 330, y: 292, w: 140, h: 48, label: 'TRACKS' };
