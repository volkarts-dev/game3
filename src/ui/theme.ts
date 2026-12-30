import { STYLE } from '../style';

export const {
  ink: INK, panel: PANEL, paper: PAPER, dim: DIM, alert: ALERT, gold: GOLD,
  selected: SELECTED, title: TITLE, titleEdge: TITLE_EDGE,
} = STYLE.ui;

/** 1ST, 2ND and so on, counted from 0. */
export const place = (index: number) => `${index + 1}${['ST', 'ND', 'RD'][index] ?? 'TH'}`;

export const formatTime = (t: number) => {
  const minutes = Math.floor(t / 60);
  const seconds = (t % 60).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, '0')}` : seconds;
};

/** On for the first part of every period; slow enough to be safe to look at. */
export const blink = (time: number, period = 0.45) => time % period < period * 0.6;
