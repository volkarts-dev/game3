import { IDLE, type Controls } from './cart';

/** Physical key positions (KeyboardEvent.code), so WASD sits right on QWERTZ and AZERTY too. */
export interface KeyLayout {
  id: string;
  label: string;
  up: string;
  down: string;
  left: string;
  right: string;
  /** Key caps for up, left, down, right. */
  caps: [string, string, string, string];
}

export const KEY_LAYOUTS: KeyLayout[] = [
  { id: 'wasd', label: 'WASD', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', caps: ['W', 'A', 'S', 'D'] },
  { id: 'arrows', label: 'ARROWS', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', caps: ['↑', '←', '↓', '→'] },
  { id: 'ijkl', label: 'IJKL', up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', caps: ['I', 'J', 'K', 'L'] },
  { id: 'numpad', label: 'NUMPAD', up: 'Numpad8', down: 'Numpad5', left: 'Numpad4', right: 'Numpad6', caps: ['8', '4', '5', '6'] },
];

const DEADZONE = 0.18;
const PRESSED = 0.5;

export interface MenuInput {
  /** Devices that pressed accelerate, brake, left or right since the last frame. */
  accelerate: string[];
  brake: string[];
  left: string[];
  right: string[];
  start: boolean;
  back: boolean;
  mute: boolean;
}

interface PadButtons { accelerate: boolean; brake: boolean; left: boolean; right: boolean; start: boolean }

export function deviceLabel(id: string): string {
  return KEY_LAYOUTS.find((k) => k.id === id)?.label ?? `GAMEPAD ${Number(id.slice(4)) + 1}`;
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

export class Input {
  private held = new Set<string>();
  private pressed: string[] = [];
  private pads = new Map<string, PadButtons>();

  constructor() {
    const ours = new Set(KEY_LAYOUTS.flatMap((k) => [k.up, k.down, k.left, k.right]).concat('Space', 'Enter', 'Escape'));
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (ours.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.push(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  private gamepads(): Gamepad[] {
    return Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
  }

  connected(device: string): boolean {
    return !device.startsWith('pad:') || this.gamepads().some((p) => `pad:${p.index}` === device);
  }

  padCount(): number {
    return this.gamepads().length;
  }

  read(device: string): Controls {
    if (device.startsWith('pad:')) {
      const pad = this.gamepads().find((p) => `pad:${p.index}` === device);
      return pad ? readPad(pad) : IDLE;
    }
    const k = KEY_LAYOUTS.find((l) => l.id === device);
    if (!k) return IDLE;
    const on = (code: string) => (this.held.has(code) ? 1 : 0);
    return { throttle: on(k.up), brake: on(k.down), steer: on(k.right) - on(k.left) };
  }

  /** Button presses since the last call. Call once per frame. */
  menu(): MenuInput {
    const keys = new Set(this.pressed);
    this.pressed = [];
    const devices = (key: 'up' | 'down' | 'left' | 'right') => KEY_LAYOUTS.filter((k) => keys.has(k[key])).map((k) => k.id);
    const out: MenuInput = {
      accelerate: devices('up'), brake: devices('down'), left: devices('left'), right: devices('right'),
      start: keys.has('Enter') || keys.has('NumpadEnter') || keys.has('Space'),
      back: keys.has('Escape'),
      mute: keys.has('KeyM'),
    };
    const seen = new Set<string>();
    for (const pad of this.gamepads()) {
      const id = `pad:${pad.index}`;
      seen.add(id);
      const c = readPad(pad);
      const now: PadButtons = {
        accelerate: c.throttle > PRESSED, brake: c.brake > PRESSED,
        left: c.steer < -PRESSED, right: c.steer > PRESSED, start: !!pad.buttons[9]?.pressed,
      };
      const before = this.pads.get(id);
      // Browsers reveal a pad on its first button press, so that press already counts.
      for (const key of ['accelerate', 'brake', 'left', 'right'] as const) {
        if (now[key] && !before?.[key]) out[key].push(id);
      }
      if (now.start && !before?.start) out.start = true;
      this.pads.set(id, now);
    }
    for (const id of this.pads.keys()) if (!seen.has(id)) this.pads.delete(id);
    return out;
  }
}
