import { IDLE, type Controls } from '../race/controls';
import { connectedPads, isPad, padId, readPad, readPadButtons, type PadButtons } from './gamepad';
import { TOUCH, Touch } from './touch';
import { KEY_LAYOUTS, readKeys, readTyped, type TypedKey } from './keyboard';

export interface MenuInput {
  /**
   * Devices that pressed each of these since the last frame. On keys, accelerate and up are the same key,
   * and so are brake and down. On a gamepad they are separate.
   */
  accelerate: string[];
  brake: string[];
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  start: boolean;
  back: boolean;
  mute: boolean;
  /** Keys for text, while someone types. */
  typed: TypedKey[];
}

export function deviceLabel(id: string): string {
  if (id === TOUCH) return 'TOUCH';
  return KEY_LAYOUTS.find((k) => k.id === id)?.label ?? `GAMEPAD ${Number(id.slice(4)) + 1}`;
}

export class Input {
  private held = new Set<string>();
  private pressed: string[] = [];
  private typed: TypedKey[] = [];
  private typing = false;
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
      const text = this.typing ? readTyped(e) : null;
      if (text) e.preventDefault();
      if (e.repeat) return;
      if (text) {
        this.typed.push({ text, code: e.code });
        return;
      }
      this.pressed.push(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  /** While someone types, the letters, Space, Backspace, Enter and Escape are text and control nothing. */
  setTyping(on: boolean): void {
    this.typing = on;
  }

  /** Let go of all keys: those still held down count again when they are pressed anew. */
  releaseKeys(): void {
    this.held.clear();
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

  /** 1 while up is held, -1 while down is held, otherwise 0. */
  direction(device: string): number {
    const pad = connectedPads().find((p) => padId(p.index) === device);
    if (pad) {
      const { up, down } = readPadButtons(pad);
      return Number(up) - Number(down);
    }
    const c = this.read(device);
    return c.throttle - c.brake;
  }

  /** Button presses since the last call. Call once per frame. */
  menu(): MenuInput {
    const keys = new Set(this.pressed);
    this.pressed = [];
    const { typed } = this;
    this.typed = [];
    const devices = (key: 'up' | 'down' | 'left' | 'right') => KEY_LAYOUTS.filter((k) => keys.has(k[key])).map((k) => k.id);
    const out: MenuInput = {
      accelerate: devices('up'), brake: devices('down'), up: devices('up'), down: devices('down'),
      left: devices('left'), right: devices('right'),
      start: keys.has('Enter') || keys.has('NumpadEnter') || keys.has('Space'),
      back: keys.has('Escape'),
      mute: keys.has('KeyM'),
      typed,
    };
    const seen = new Set<string>();
    for (const pad of connectedPads()) {
      const id = padId(pad.index);
      seen.add(id);
      const now = readPadButtons(pad);
      const before = this.pads.get(id);
      // Browsers reveal a pad on its first button press, so that press already counts.
      for (const key of ['accelerate', 'brake', 'up', 'down', 'left', 'right'] as const) {
        if (now[key] && !before?.[key]) out[key].push(id);
      }
      if (now.start && !before?.start) out.start = true;
      if (now.back && !before?.back) out.back = true;
      this.pads.set(id, now);
    }
    for (const id of this.pads.keys()) if (!seen.has(id)) this.pads.delete(id);
    return out;
  }
}
