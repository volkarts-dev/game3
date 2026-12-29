import type { Track } from '../track/types';
import type { Cart } from './cart';
import type { Controls } from './controls';

/** Drives a cart along the centreline. Used behind the title screen and in tests. */
export function autopilot(track: Track, cart: Cart, offset = 0, pace = 1): Controls {
  const n = track.samples.length;
  const look = Math.round((22 + cart.forward * 0.17) / track.step);
  const p = track.samples[(cart.sample + look) % n];
  const tx = p.x - p.ty * offset;
  const ty = p.y + p.tx * offset;
  let error = Math.atan2(ty - cart.y, tx - cart.x) - cart.angle;
  error = Math.atan2(Math.sin(error), Math.cos(error));
  const steer = Math.max(-1, Math.min(1, error * 3));
  return { throttle: Math.abs(error) > 0.6 ? 0.35 * pace : pace, brake: 0, steer };
}
