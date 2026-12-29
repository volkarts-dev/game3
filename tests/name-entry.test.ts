import { beforeEach, describe, expect, it } from 'vitest';
import { readPadButtons } from '../src/input/gamepad';
import type { MenuInput } from '../src/input/input';
import { readTyped } from '../src/input/keyboard';
import { NameEntry } from '../src/names/name-entry';
import { NameStore } from '../src/names/name-store';

type Press = 'accelerate' | 'brake' | 'up' | 'down' | 'left' | 'right';

const PAD = 'pad:0';
const FRAME = 1 / 60;

function menu(device: string, presses: Press[]): MenuInput {
  const list = (k: Press) => (presses.includes(k) ? [device] : []);
  return {
    accelerate: list('accelerate'), brake: list('brake'), up: list('up'), down: list('down'),
    left: list('left'), right: list('right'), start: false, back: false, mute: false, typed: [],
  };
}

/** On keys, up and accelerate are one key, and so are down and brake. */
const KEYS: Record<string, Press[]> = { up: ['up', 'accelerate'], down: ['down', 'brake'], left: ['left'], right: ['right'] };

let names: NameStore;
let entry: NameEntry;
let held = 0;
const press = (device: string, ...presses: Press[]) => entry.update(menu(device, presses), { direction: () => held }, FRAME);

beforeEach(() => {
  names = new NameStore();
  entry = new NameEntry(names, () => {});
  held = 0;
});

describe('entering a name', () => {
  it('works with a gamepad alone', () => {
    entry.open(PAD);
    for (let i = 0; i < 4; i++) press(PAD, 'up');
    press(PAD, 'accelerate');
    press(PAD, 'up');
    press(PAD, 'right');
    press(PAD, 'down');
    press(PAD, 'accelerate');
    expect(entry.editor(PAD)?.letters.join('')).toBe('DAZ');
    expect(names.get(PAD)).toBe('');
    press(PAD, 'accelerate');
    expect(entry.editor(PAD)).toBeUndefined();
    expect(names.get(PAD)).toBe('DAZ');
  });

  it('goes back with B, and leaves the old name alone when backing out', () => {
    names.set(PAD, 'BOB');
    entry.open(PAD);
    press(PAD, 'up');
    press(PAD, 'accelerate');
    press(PAD, 'brake');
    expect(entry.editor(PAD)?.position).toBe(0);
    press(PAD, 'brake');
    expect(entry.editor(PAD)).toBeUndefined();
    expect(names.get(PAD)).toBe('BOB');
  });

  it.each([[PAD, ['brake'], ['accelerate']], ['arrows', KEYS.down, KEYS.up]] as const)('cancels or accepts on OK: %s', (device, cancel, accept) => {
    names.set(device, 'BOB');
    const toOk = () => {
      entry.open(device);
      press(device, 'up');
      for (let i = 0; i < 3; i++) press(device, 'right');
    };
    toOk();
    // Nothing is left for the lobby, where the same button would leave the game.
    expect(press(device, ...cancel).brake).toEqual([]);
    expect(entry.editor(device)).toBeUndefined();
    expect(names.get(device)).toBe('BOB');
    toOk();
    press(device, ...accept);
    expect(entry.editor(device)).toBeUndefined();
    expect(names.get(device)).toBe('COB');
  });

  it('works with the four keys of a keyboard layout', () => {
    entry.open('wasd');
    for (const key of ['up', 'right', 'down', 'right', 'up', 'up', 'right']) press('wasd', ...KEYS[key]);
    expect(entry.editor('wasd')?.letters.join('')).toBe('AZB');
    press('wasd', ...KEYS.up);
    expect(names.get('wasd')).toBe('AZB');
  });

  it('spins through the letters while up is held', () => {
    entry.open(PAD);
    press(PAD, 'up');
    held = 1;
    for (let i = 0; i < 20; i++) press(PAD);
    expect(entry.editor(PAD)?.letters[0]).toBe('A');
    for (let i = 0; i < 40; i++) press(PAD);
    expect(entry.editor(PAD)!.letters[0] > 'D').toBe(true);
  });

  it('is optional: empty boxes mean no name', () => {
    names.set(PAD, 'A');
    entry.open(PAD);
    press(PAD, 'down');
    for (let i = 0; i < 4; i++) press(PAD, 'accelerate');
    expect(names.get(PAD)).toBe('');
  });

  it('keeps the input of a player who is editing away from the lobby, but not that of others', () => {
    entry.open('wasd');
    const mine = press('wasd', 'down', 'brake', 'left');
    expect([...mine.brake, ...mine.left]).toEqual([]);
    expect(press('arrows', 'up', 'accelerate').accelerate).toEqual(['arrows']);
    expect(names.get('arrows')).toBe('');
  });

  it('keeps all names on start, and says whether one was new', () => {
    entry.open('wasd');
    expect(entry.finishAll()).toBe(false);
    entry.open('wasd');
    entry.open(PAD);
    press(PAD, 'up');
    expect(entry.finishAll()).toBe(true);
    expect(names.get(PAD)).toBe('A');
  });
});

describe('typing a name', () => {
  const type = (...texts: string[]) => {
    const typed = texts.map((text) => ({ text, code: text.length === 1 ? `Key${text}` : text }));
    return entry.update({ ...menu('', []), typed }, { direction: () => 0 }, FRAME);
  };

  it('fills the boxes and confirms with Enter', () => {
    entry.open('wasd');
    type('D', 'A');
    type('N');
    type('X');
    expect(names.get('wasd')).toBe('');
    type('Enter');
    expect(names.get('wasd')).toBe('DAN');
    expect(entry.typist).toBeUndefined();
  });

  it('replaces an old name and corrects with Backspace', () => {
    names.set('wasd', 'MAX');
    entry.open('wasd');
    type('B', 'O', 'P', 'Backspace', 'Backspace', 'I', 'Enter');
    expect(names.get('wasd')).toBe('BI');
    entry.open('wasd');
    type('Backspace', 'Backspace', 'Enter');
    expect(names.get('wasd')).toBe('I');
  });

  it('goes to the first keyboard player and never to a gamepad', () => {
    entry.open(PAD);
    expect(entry.typist).toBeUndefined();
    type('Q');
    entry.open('ijkl');
    entry.open('arrows');
    type('L', 'E', 'O', 'Enter', 'T', 'I', 'M');
    expect(names.get('ijkl')).toBe('LEO');
    expect(entry.editor('arrows')?.name).toBe('TIM');
    expect(entry.editor(PAD)?.name).toBe('');
  });

  it('accepts with up and cancels with down on OK, also where those are letters', () => {
    entry.open('wasd');
    type('S', 'W', 'S', 'I', 'K');
    expect(names.get('wasd')).toBe('');
    type('W');
    expect(names.get('wasd')).toBe('SWS');
    entry.open('wasd');
    type('T', 'O', 'M', 'S');
    expect(entry.typist).toBeUndefined();
    expect(names.get('wasd')).toBe('SWS');
  });

  it('reads the letter that is printed on the key', () => {
    expect(readTyped({ key: 'z', code: 'KeyY' })).toBe('Z');
    expect(readTyped({ key: 'ф', code: 'KeyA' })).toBe('A');
    expect(readTyped({ key: ' ', code: 'Space' })).toBe(' ');
    expect(readTyped({ key: 'ArrowUp', code: 'ArrowUp' })).toBeNull();
    expect(readTyped({ key: '8', code: 'Numpad8' })).toBeNull();
  });
});

describe('gamepad directions in menus', () => {
  const pad = (axes: number[], ...buttons: number[]) => ({
    axes, buttons: Array.from({ length: 17 }, (_, i) => ({ value: Number(buttons.includes(i)), pressed: buttons.includes(i) })),
  }) as unknown as Gamepad;
  const on = (p: Gamepad) => Object.entries(readPadButtons(p)).filter(([, v]) => v).map(([k]) => k);

  it('reads the d-pad and the stick, one direction at a time', () => {
    expect(on(pad([0, 0], 12))).toEqual(['up']);
    expect(on(pad([0, 0], 13))).toEqual(['down']);
    expect(on(pad([0, 0], 15))).toEqual(['right']);
    expect(on(pad([0, -1]))).toEqual(['up']);
    expect(on(pad([0.7, -0.8]))).toEqual(['up']);
    expect(on(pad([0.9, -0.6]))).toEqual(['right']);
    expect(on(pad([0.1, 0.1]))).toEqual([]);
  });
});
