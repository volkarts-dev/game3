import type { Controls } from '../race/controls';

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

/** True for a device whose controls are letters, so it cannot steer and type at the same time. */
export const hasLetterKeys = (device: string) => KEY_LAYOUTS.some((k) => k.id === device && k.up.startsWith('Key'));

/** A key pressed while someone types. */
export interface TypedKey {
  /** A to Z, a blank, 'Backspace', 'Enter' or 'Escape'. */
  text: string;
  /** Its position, which tells whether it is also the up or down of a layout. */
  code: string;
}

/** What a key means in a name. Null for keys that mean nothing there. */
export function readTyped(e: Pick<KeyboardEvent, 'key' | 'code'>): string | null {
  if ([' ', 'Backspace', 'Enter', 'Escape'].includes(e.key)) return e.key;
  if (/^[a-z]$/i.test(e.key)) return e.key.toUpperCase();
  // On keyboards without Latin letters, go by the position of the key.
  return /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : null;
}

/** Controls for one layout, from the set of keys held down. */
export function readKeys(layout: KeyLayout, held: Set<string>): Controls {
  const on = (code: string) => (held.has(code) ? 1 : 0);
  return { throttle: on(layout.up), brake: on(layout.down), steer: on(layout.right) - on(layout.left) };
}
