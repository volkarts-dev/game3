import type { Heading } from '../race/steer-towards';

export const TOUCH = 'touch';

export interface Point { x: number; y: number }

/** All distances in CSS pixels, so they feel the same on every phone. */
const DEAD_ZONE = 10;
const FULL_POWER = 36;
/** The anchor follows the thumb beyond this, so changing direction never needs a long way back. */
const LEASH = 60;
const TAP_MOVE = 14;
const TAP_TIME = 500;

interface Finger { id: number; start: Point; startTime: number; anchor: Point; now: Point }

/** One thumb drives: drag in the direction the cart should go. A short touch is a tap. */
export class Touch {
  /** True when this device is mainly used by touch, so the screens show taps instead of keys. */
  preferred = window.matchMedia('(pointer: coarse)').matches;
  private finger: Finger | null = null;
  private tapped: Point[] = [];

  constructor(target: HTMLElement) {
    const isTouch = (e: PointerEvent) => e.pointerType !== 'mouse';
    target.addEventListener('pointerdown', (e) => {
      if (!isTouch(e)) return;
      this.preferred = true;
      if (this.finger) return;
      const p = { x: e.clientX, y: e.clientY };
      this.finger = { id: e.pointerId, start: p, startTime: e.timeStamp, anchor: p, now: p };
      target.setPointerCapture(e.pointerId);
    });
    target.addEventListener('pointermove', (e) => {
      if (this.finger?.id === e.pointerId) this.move(this.finger, e.clientX, e.clientY);
    });
    target.addEventListener('pointerup', (e) => {
      const f = this.finger;
      if (f?.id !== e.pointerId) return;
      this.finger = null;
      const moved = Math.hypot(e.clientX - f.start.x, e.clientY - f.start.y);
      if (moved < TAP_MOVE && e.timeStamp - f.startTime < TAP_TIME) this.tapped.push(f.start);
    });
    target.addEventListener('pointercancel', (e) => {
      if (this.finger?.id === e.pointerId) this.finger = null;
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private move(f: Finger, x: number, y: number): void {
    f.now = { x, y };
    const dx = x - f.anchor.x;
    const dy = y - f.anchor.y;
    const d = Math.hypot(dx, dy);
    if (d <= LEASH) return;
    f.anchor = { x: x - (dx / d) * LEASH, y: y - (dy / d) * LEASH };
  }

  /** The thumb and the point it is dragged from, to draw them. */
  get stick(): { anchor: Point; now: Point } | null {
    return this.finger;
  }

  /** Where the finger rests, once it is down for too long to be a tap. */
  get longPress(): Point | null {
    const f = this.finger;
    if (!f || performance.now() - f.startTime < TAP_TIME) return null;
    return Math.hypot(f.now.x - f.start.x, f.now.y - f.start.y) < TAP_MOVE ? f.start : null;
  }

  get heading(): Heading | null {
    if (!this.finger) return null;
    const { anchor, now } = this.finger;
    const dx = now.x - anchor.x;
    const dy = now.y - anchor.y;
    const d = Math.hypot(dx, dy);
    if (d < DEAD_ZONE) return null;
    return { angle: Math.atan2(dy, dx), power: Math.min(1, d / FULL_POWER) };
  }

  /** Taps since the last call, in window coordinates. */
  takeTaps(): Point[] {
    const taps = this.tapped;
    this.tapped = [];
    return taps;
  }
}
