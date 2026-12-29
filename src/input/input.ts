import { IDLE, type Controls } from '../race/controls';
import { connectedPads, isPad, padId, readPad, readPadButtons, type PadButtons } from './gamepad';
import { TOUCH, Touch } from './touch';
import { KEY_LAYOUTS, readKeys } from './keyboard';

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

export function deviceLabel(id: string): string {
  if (id === TOUCH) return 'TOUCH';
  return KEY_LAYOUTS.find((k) => k.id === id)?.label ?? `GAMEPAD ${Number(id.slice(4)) + 1}`;
}

export class Input {
  private held = new Set<string>();
  private pressed: string[] = [];
  private pads = new Map<string, PadButtons>();

  readonly touch: Touch;

  constructor(target: HTMLElement) {
    this.touch = new Touch(target);
    const ours = new Set(KEY_LAYOUTS.flatMap((k) => [k.up, k.down, k.left, k.right]).concat('Space', 'Enter', 'Escape'));
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (ours.has(e.code)) {
        e.preventDefault();
        this.touch.preferred = false;
      }
      if (!e.repeat) this.pressed.push(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  connected(device: string): boolean {
    return !isPad(device) || connectedPads().some((p) => padId(p.index) === device);
  }

  padCount(): number {
    return connectedPads().length;
  }

  read(device: string): Controls {
    if (isPad(device)) {
      const pad = connectedPads().find((p) => padId(p.index) === device);
      return pad ? readPad(pad) : IDLE;
    }
    const k = KEY_LAYOUTS.find((l) => l.id === device);
    return k ? readKeys(k, this.held) : IDLE;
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
    for (const pad of connectedPads()) {
      const id = padId(pad.index);
      seen.add(id);
      const now = readPadButtons(pad);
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
