import type { RGB } from '../art/palette';

export const INK: RGB = [18, 20, 28];
export const PANEL: RGB = [30, 33, 46];
export const PAPER: RGB = [244, 242, 228];
export const DIM: RGB = [150, 156, 172];
export const ALERT: RGB = [255, 60, 52];
export const GOLD: RGB = [255, 210, 74];

/** 1ST, 2ND and so on, counted from 0. */
export const place = (index: number) => `${index + 1}${['ST', 'ND', 'RD'][index] ?? 'TH'}`;

export const formatTime = (t: number) => {
  const minutes = Math.floor(t / 60);
  const seconds = (t % 60).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, '0')}` : seconds;
};

/** On for the first part of every period; slow enough to be safe to look at. */
export const blink = (time: number, period = 0.45) => time % period < period * 0.6;
