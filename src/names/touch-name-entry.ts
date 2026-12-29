import { TOUCH } from '../input/touch';
import { inside, type Spot } from '../ui/buttons';
import { arrowButton, letterBox, NAME_CANCEL, NAME_CLEAR, NAME_OK } from '../ui/touch-name-screen';
import { HoldRepeat } from './hold-repeat';
import { NAME_LENGTH, NameEditor } from './name-editor';
import type { NameStore } from './name-store';

/** Name entry on a phone: arrow buttons above and below each letter, which repeat while held. */
export class TouchNameEntry {
  editor: NameEditor | null = null;
  private repeat = new HoldRepeat();

  constructor(
    private names: NameStore,
    private onStep: () => void,
    private onAccept: (device: string, name: string) => void,
  ) {}

  open(): void {
    this.editor = new NameEditor(this.names.get(TOUCH));
  }

  tap(p: Spot): void {
    const { editor } = this;
    if (!editor) return;
    if (inside(NAME_OK, p)) {
      this.editor = null;
      this.names.set(TOUCH, editor.name);
      this.onAccept(TOUCH, editor.name);
    } else if (inside(NAME_CANCEL, p)) this.editor = null;
    else if (inside(NAME_CLEAR, p)) editor.clear();
    else this.turnAt(p, 1);
    this.onStep();
  }

  /** Call every frame with the point that is being held down, or null. */
  hold(p: Spot | null, dt: number): void {
    if (!p) this.repeat.restart();
    else if (this.editor) {
      const steps = this.repeat.steps(dt);
      if (steps > 0 && this.turnAt(p, steps)) this.onStep();
    }
  }

  private turnAt(p: Spot, steps: number): boolean {
    for (let box = 0; box < NAME_LENGTH; box++) {
      const direction = inside(arrowButton(box, 1), p) ? 1 : inside(arrowButton(box, -1), p) ? -1 : 0;
      if (direction === 0 && !inside(letterBox(box), p)) continue;
      this.editor!.position = box;
      this.editor!.turn(direction * steps);
      return direction !== 0;
    }
    return false;
  }
}
