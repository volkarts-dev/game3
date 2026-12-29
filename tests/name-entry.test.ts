import { beforeEach, describe, expect, it } from 'vitest';
import { readPadButtons } from '../src/input/gamepad';
import type { MenuInput } from '../src/input/input';
import { readTyped } from '../src/input/keyboard';
import { GRACE, NameEntry } from '../src/names/name-entry';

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

let names: Map<string, string>;
let entry: NameEntry;
let accepted: string[];
let held = 0;
const press = (device: string, ...presses: Press[]) => entry.update(menu(device, presses), { direction: () => held }, FRAME);

/** Open the boxes and wait until they react. */
function open(...devices: string[]) {
  entry.open(devices);
  entry.update(menu('', []), { direction: () => 0 }, GRACE);
}

beforeEach(() => {
  names = new Map();
  accepted = [];
  entry = new NameEntry((device) => names.get(device) ?? '', () => {}, (device, name) => {
    accepted.push(`${device}=${name}`);
    names.set(device, name);
  });
  held = 0;
});

describe('entering a name', () => {
  it('works with a gamepad alone', () => {
    open(PAD);
    for (let i = 0; i < 4; i++) press(PAD, 'up');
    press(PAD, 'accelerate');
    press(PAD, 'up');
    press(PAD, 'right');
    press(PAD, 'down');
    press(PAD, 'accelerate');
    expect(entry.editor(PAD)?.letters.join('')).toBe('DAZ');
    expect(accepted).toEqual([]);
    press(PAD, 'accelerate');
    expect(entry.editor(PAD)).toBeUndefined();
    expect(names.get(PAD)).toBe('DAZ');
  });

  it('goes back with B, and leaves the old name alone when backing out', () => {
    names.set(PAD, 'BOB');
    open(PAD);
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
      open(device);
      press(device, 'up');
      for (let i = 0; i < 3; i++) press(device, 'right');
    };
    toOk();
    press(device, ...cancel);
    expect(accepted).toEqual([]);
    expect(entry.editor(device)).toBeUndefined();
    expect(names.get(device)).toBe('BOB');
    toOk();
    press(device, ...accept);
    expect(entry.editor(device)).toBeUndefined();
    expect(accepted).toEqual([`${device}=COB`]);
    expect(names.get(device)).toBe('COB');
  });

  it('works with the four keys of a keyboard layout', () => {
    open('wasd', 'arrows');
    for (const key of ['up', 'right', 'down', 'right', 'up', 'up', 'right']) press('wasd', ...KEYS[key]);
    expect(entry.editor('wasd')?.letters.join('')).toBe('AZB');
    press('wasd', ...KEYS.up);
    expect(names.get('wasd')).toBe('AZB');
  });

  it('spins through the letters while up is held', () => {
    open(PAD);
    press(PAD, 'up');
    held = 1;
    for (let i = 0; i < 20; i++) press(PAD);
    expect(entry.editor(PAD)?.letters[0]).toBe('A');
    for (let i = 0; i < 40; i++) press(PAD);
    expect(entry.editor(PAD)!.letters[0] > 'D').toBe(true);
  });

  it('is optional: empty boxes mean no name', () => {
    names.set(PAD, 'A');
    open(PAD);
    press(PAD, 'down');
    for (let i = 0; i < 4; i++) press(PAD, 'accelerate');
    expect(names.get(PAD)).toBe('');
  });

  it('lets everyone edit at the same time', () => {
    open(PAD, 'pad:1', 'wasd', 'arrows');
    for (const device of [PAD, 'pad:1']) press(device, 'up');
    press('pad:1', 'up');
    press('wasd', ...KEYS.down);
    press('arrows', ...KEYS.up);
    press('arrows', ...KEYS.right);
    expect([PAD, 'pad:1', 'wasd', 'arrows'].map((d) => entry.editor(d)?.name)).toEqual(['A', 'B', 'Z', 'A']);
    for (let i = 0; i < 4; i++) press(PAD, 'accelerate');
    expect(accepted).toEqual([`${PAD}=A`]);
    expect(entry.active).toBe(true);
    entry.keepOnly((device) => device === 'arrows');
    expect(entry.editor('pad:1')).toBeUndefined();
    for (let i = 0; i < 3; i++) press('arrows', ...KEYS.right);
    expect(accepted).toEqual([`${PAD}=A`, 'arrows=A']);
    expect(entry.active).toBe(false);
  });

  it('ignores the last steering of the race', () => {
    entry.open([PAD]);
    press(PAD, 'accelerate', 'up');
    expect(entry.editor(PAD)).toMatchObject({ position: 0, name: '' });
  });
});

describe('typing a name', () => {
  const type = (...texts: string[]) => {
    const typed = texts.map((text) => ({ text, code: text.length === 1 ? `Key${text}` : text }));
    return entry.update({ ...menu('', []), typed }, { direction: () => 0 }, FRAME);
  };

  it('fills the boxes and confirms with Enter', () => {
    open('wasd');
    type('D', 'A');
    type('N');
    type('X');
    expect(accepted).toEqual([]);
    type('Enter');
    expect(names.get('wasd')).toBe('DAN');
    expect(entry.typist).toBeUndefined();
  });

  it('replaces an old name and corrects with Backspace', () => {
    names.set('wasd', 'MAX');
    open('wasd');
    type('B', 'O', 'P', 'Backspace', 'Backspace', 'I', 'Enter');
    expect(names.get('wasd')).toBe('BI');
    open('wasd');
    type('Backspace', 'Backspace', 'Enter');
    expect(names.get('wasd')).toBe('I');
  });

  it('is for a player who has the keyboard alone', () => {
    open(PAD, 'ijkl');
    type('L', 'E', 'O');
    expect(entry.typist).toBe('ijkl');
    expect(entry.editor('ijkl')?.name).toBe('LEO');
    expect(entry.editor(PAD)?.name).toBe('');
    type('Escape');
    expect(entry.editor('ijkl')).toBeUndefined();
    expect(accepted).toEqual([]);
  });

  it('is off when two players share the keyboard, also after one of them is done', () => {
    open('wasd', 'arrows');
    expect(entry.typist).toBeUndefined();
    for (let i = 0; i < 4; i++) press('arrows', ...KEYS.right);
    expect(entry.editor('arrows')).toBeUndefined();
    expect(entry.typist).toBeUndefined();
    expect(entry.editor('wasd')).toBeDefined();
  });

  it('accepts with up and cancels with down on OK, also where those are letters', () => {
    open('wasd');
    type('S', 'W', 'S', 'I', 'K');
    expect(accepted).toEqual([]);
    type('W');
    expect(names.get('wasd')).toBe('SWS');
    open('wasd');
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
