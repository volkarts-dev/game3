import type { Track } from '../track/types';
import type { Ctx } from './canvas';
import { bayer } from './dither';

export function startLine(g: Ctx, track: Track): void {
  const p = track.samples[0];
  const hw = track.level.halfWidth;
  for (let y = Math.floor(p.y - hw); y < p.y + hw; y++) {
    for (let x = Math.floor(p.x - hw); x < p.x + hw; x++) {
      const along = (x + 0.5 - p.x) * p.tx + (y + 0.5 - p.y) * p.ty;
      const across = -(x + 0.5 - p.x) * p.ty + (y + 0.5 - p.y) * p.tx;
      if (Math.abs(along) > 4 || Math.abs(across) > hw - 3) continue;
      g.fillStyle = (Math.floor(along / 4) + Math.floor(across / 4)) & 1 ? '#f4f4ea' : '#17181d';
      g.fillRect(x, y, 1, 1);
    }
  }
}

/** Worn painted chevrons that show the racing direction even when nobody is lost. */
export function directionArrows(g: Ctx, track: Track): void {
  const n = track.samples.length;
  const every = Math.round(108 / track.step);
  for (let i = Math.round(every / 2); i < n - 40 / track.step; i += every) {
    const p = track.samples[i];
    if (track.crossings.some(({ x: cx, y: cy }) => Math.hypot(p.x - cx, p.y - cy) < 34)) continue;
    for (let y = Math.floor(p.y - 12); y < p.y + 12; y++) {
      for (let x = Math.floor(p.x - 12); x < p.x + 12; x++) {
        const along = (x + 0.5 - p.x) * p.tx + (y + 0.5 - p.y) * p.ty;
        const across = Math.abs(-(x + 0.5 - p.x) * p.ty + (y + 0.5 - p.y) * p.tx);
        const v = along + across;
        if (across < 9 && v > 0 && v < 5) {
          g.fillStyle = bayer(x, y) < 0.85 ? '#aeb0b6' : '#83858f';
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}
