import { isPad } from '../input/gamepad';
import type { Input, MenuInput } from '../input/input';
import { KEY_LAYOUTS, type TypedKey } from '../input/keyboard';
import { HoldRepeat } from './hold-repeat';
import { NameEditor, OK } from './name-editor';
import type { NameStore } from './name-store';

interface Entry { editor: NameEditor; repeat: HoldRepeat }

/** Seconds before the boxes react, so the last steering of the race does not end up in the name. */
export const GRACE = 0.5;

/**
 * Name entry for the top ten. Everyone edits at the same time, each with their own device: up and down turn
 * the letter, left and right move between the boxes. On a gamepad A also moves on and B goes back.
 * On the OK box, A or up accepts the name, and B or down cancels.
 * A player who has the keyboard alone can also type. With more of them on it, each needs their own keys.
 */
export class NameEntry {
  private entries = new Map<string, Entry>();
  private keyboardPlayer?: string;
  private grace = 0;

  constructor(
    private names: NameStore,
    private onStep: () => void,
    private onAccept: (device: string, name: string) => void,
  ) {}

  /** Start with the names that were last entered on these devices. */
  open(devices: string[]): void {
    this.entries = new Map(devices.map((d) => [d, { editor: new NameEditor(this.names.get(d)), repeat: new HoldRepeat() }]));
    const onKeys = devices.filter((d) => !isPad(d));
    this.keyboardPlayer = onKeys.length === 1 ? onKeys[0] : undefined;
    this.grace = GRACE;
  }

  get active(): boolean {
    return this.entries.size > 0;
  }

  editor(device: string): NameEditor | undefined {
    return this.entries.get(device)?.editor;
  }

  /** The player who gets the typed letters. */
  get typist(): string | undefined {
    const { keyboardPlayer } = this;
    return keyboardPlayer && this.entries.has(keyboardPlayer) ? keyboardPlayer : undefined;
  }

  update(m: MenuInput, input: Pick<Input, 'direction'>, dt: number): void {
    if (this.grace > 0) {
      this.grace -= dt;
      return;
    }
    for (const key of m.typed) this.type(key);
    for (const [device, entry] of [...this.entries]) this.edit(device, entry, m, input.direction(device), dt);
  }

  private type({ text, code }: TypedKey): void {
    const { typist } = this;
    const editor = typist && this.editor(typist);
    if (!editor) return;
    this.onStep();
    // Behind the last letter, the letters that steer this player are up and down again.
    const keys = editor.position === OK ? KEY_LAYOUTS.find((k) => k.id === typist) : undefined;
    if (text === 'Enter' || code === keys?.up) this.accept(typist, editor);
    else if (text === 'Escape' || code === keys?.down) this.entries.delete(typist);
    else if (text === 'Backspace') editor.erase();
    else editor.type(text);
  }

  private edit(device: string, { editor, repeat }: Entry, m: MenuInput, held: number, dt: number): void {
    if (editor.position === OK && m.brake.includes(device)) {
      this.entries.delete(device);
      return;
    }
    const pressed = Number(m.up.includes(device)) - Number(m.down.includes(device));
    if (pressed !== 0) {
      repeat.restart();
      editor.turn(pressed);
      this.onStep();
    } else if (held !== 0) {
      const steps = repeat.steps(dt);
      if (steps > 0 && editor.position !== OK) {
        editor.turn(held * steps);
        this.onStep();
      }
    }

    // Keys have no confirm button of their own, so up confirms on the OK box.
    const forward = m.right.includes(device)
      || (m.accelerate.includes(device) && (isPad(device) || editor.position === OK));
    const back = m.left.includes(device) || (isPad(device) && m.brake.includes(device));
    if (forward) {
      this.onStep();
      if (editor.next()) this.accept(device, editor);
    } else if (back && editor.previous() && isPad(device) && m.brake.includes(device)) {
      this.entries.delete(device);
    }
  }

  private accept(device: string, editor: NameEditor): void {
    this.entries.delete(device);
    this.names.set(device, editor.name);
    this.onAccept(device, editor.name);
  }

  /** Forget the editors of players whose gamepad is gone. */
  keepOnly(connected: (device: string) => boolean): void {
    for (const device of [...this.entries.keys()]) if (!connected(device)) this.entries.delete(device);
  }
}
