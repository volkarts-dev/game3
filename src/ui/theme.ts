import type { RGB } from '../art/palette';
import type { Racer } from '../race/types';

export const INK: RGB = [18, 20, 28];
export const PANEL: RGB = [30, 33, 46];
export const PAPER: RGB = [244, 242, 228];
export const DIM: RGB = [150, 156, 172];
export const ALERT: RGB = [255, 60, 52];
export const GOLD: RGB = [255, 210, 74];

export const PLACES = ['1ST', '2ND', '3RD', '4TH'];

export const racerName = (r: Racer) => (r.skill ? 'CPU' : `P${r.player + 1}`);

export const formatTime = (t: number) => {
  const minutes = Math.floor(t / 60);
  const seconds = (t % 60).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, '0')}` : seconds;
};

/** On for the first part of every period; slow enough to be safe to look at. */
export const blink = (time: number, period = 0.45) => time % period < period * 0.6;
