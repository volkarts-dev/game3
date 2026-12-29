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

/** Controls for one layout, from the set of keys held down. */
export function readKeys(layout: KeyLayout, held: Set<string>): Controls {
  const on = (code: string) => (held.has(code) ? 1 : 0);
  return { throttle: on(layout.up), brake: on(layout.down), steer: on(layout.right) - on(layout.left) };
}
