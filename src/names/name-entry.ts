import { isPad } from '../input/gamepad';
import type { Input, MenuInput } from '../input/input';
import { KEY_LAYOUTS, type TypedKey } from '../input/keyboard';
import { HoldRepeat } from './hold-repeat';
import { NameEditor, OK } from './name-editor';
import type { NameStore } from './name-store';

interface Entry { editor: NameEditor; repeat: HoldRepeat }

/**
 * Name entry in the lobby. Everyone edits at the same time, each with their own device: up and down turn
 * the letter, left and right move between the boxes. On a gamepad A also moves on and B goes back.
 * On the OK box, A or up accepts the name, and B or down cancels.
 * On the keyboard, which there is only one of, the first player who opened the boxes can also type.
 */
export class NameEntry {
  private entries = new Map<string, Entry>();

  constructor(private names: NameStore, private onStep: () => void) {}

  editor(device: string): NameEditor | undefined {
    return this.entries.get(device)?.editor;
  }

  /** The player who gets the typed letters. */
  get typist(): string | undefined {
    return [...this.entries.keys()].find((device) => !isPad(device));
  }

  open(device: string): void {
    this.entries.set(device, { editor: new NameEditor(this.names.get(device)), repeat: new HoldRepeat() });
  }

  /** Handle the devices that are editing. Returns the input that is left for the rest of the lobby. */
  update(m: MenuInput, input: Pick<Input, 'direction'>, dt: number): MenuInput {
    const busy = new Set(this.entries.keys());
    for (const key of m.typed) this.type(key);
    for (const [device, entry] of [...this.entries]) this.edit(device, entry, m, input.direction(device), dt);
    const free = (list: string[]) => list.filter((d) => !busy.has(d));
    return {
      ...m, accelerate: free(m.accelerate), brake: free(m.brake),
      up: free(m.up), down: free(m.down), left: free(m.left), right: free(m.right),
    };
  }

  private type({ text, code }: TypedKey): void {
    const { typist } = this;
    const editor = typist && this.editor(typist);
    if (!editor) return;
    this.onStep();
    // Behind the last letter, the letters that steer this player are up and down again.
    const keys = editor.position === OK ? KEY_LAYOUTS.find((k) => k.id === typist) : undefined;
    if (text === 'Enter' || code === keys?.up) this.finish(typist);
    else if (code === keys?.down) this.entries.delete(typist);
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
      if (editor.next()) this.finish(device);
    } else if (back && editor.previous() && isPad(device) && m.brake.includes(device)) {
      this.entries.delete(device);
    }
  }

  private finish(device: string): void {
    const editor = this.editor(device);
    if (editor) this.names.set(device, editor.name);
    this.entries.delete(device);
  }

  /** Keep what everyone has entered. True when that changed a name. */
  finishAll(): boolean {
    const changed = [...this.entries.values()].some((e) => e.editor.changed);
    for (const device of [...this.entries.keys()]) this.finish(device);
    return changed;
  }

  cancelAll(): void {
    this.entries.clear();
  }

  /** Forget editors of players who are gone. */
  keepOnly(players: string[]): void {
    for (const device of [...this.entries.keys()]) if (!players.includes(device)) this.entries.delete(device);
  }
}
