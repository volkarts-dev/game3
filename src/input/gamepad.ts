import type { Controls } from '../race/controls';

const DEADZONE = 0.18;
const PRESSED = 0.5;

export interface PadButtons {
  accelerate: boolean;
  brake: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  start: boolean;
  back: boolean;
}

export const padId = (index: number) => `pad:${index}`;
export const isPad = (device: string) => device.startsWith('pad:');

export function connectedPads(): Gamepad[] {
  return Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
}

export function readPad(pad: Gamepad): Controls {
  const button = (i: number) => pad.buttons[i]?.value ?? 0;
  const axis = pad.axes[0] ?? 0;
  let steer = Math.abs(axis) < DEADZONE ? 0 : (Math.abs(axis) - DEADZONE) / (1 - DEADZONE) * Math.sign(axis);
  if (button(14)) steer = -1;
  if (button(15)) steer = 1;
  const trigger = (v: number) => (v < 0.05 ? 0 : v);
  return {
    throttle: trigger(Math.max(button(7), button(0))),
    brake: trigger(Math.max(button(6), button(1), button(2))),
    steer: Math.max(-1, Math.min(1, steer)),
  };
}

/** The same pad as on/off buttons, for menus. */
export function readPadButtons(pad: Gamepad): PadButtons {
  const c = readPad(pad);
  const button = (i: number) => !!pad.buttons[i]?.pressed;
  const [x = 0, y = 0] = pad.axes;
  // A stick pushed up is never quite straight: only its main direction counts.
  const upright = Math.abs(y) > Math.abs(x);
  const sideways = !upright || button(14) || button(15);
  return {
    accelerate: c.throttle > PRESSED, brake: c.brake > PRESSED,
    up: button(12) || (upright && y < -PRESSED), down: button(13) || (upright && y > PRESSED),
    left: sideways && c.steer < -PRESSED, right: sideways && c.steer > PRESSED,
    start: button(9), back: button(8),
  };
}
