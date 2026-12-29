import { mod } from '../core/math';

/** The blank comes first, so a box starts empty and one step up gives A. */
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const NAME_LENGTH = 3;
/** Cursor position behind the last letter. */
export const OK = NAME_LENGTH;

/** Three letter boxes and an OK box, like the high score entry of an arcade machine. */
export class NameEditor {
  readonly letters: string[];
  position = 0;
  private before: string;

  constructor(name: string) {
    this.letters = [...name.padEnd(NAME_LENGTH)].slice(0, NAME_LENGTH);
    this.before = this.name;
  }

  /** Empty when all boxes are blank: the player goes without a name. */
  get name(): string {
    return this.letters.join('').trim();
  }

  get changed(): boolean {
    return this.name !== this.before;
  }

  turn(by: number, box = this.position): void {
    if (box >= NAME_LENGTH) return;
    this.letters[box] = LETTERS[mod(LETTERS.indexOf(this.letters[box]) + by, LETTERS.length)];
  }

  /** Move on. True when that confirms the name. */
  next(): boolean {
    if (this.position === OK) return true;
    this.position++;
    return false;
  }

  /** Move back. True when that leaves the editor. */
  previous(): boolean {
    if (this.position === 0) return true;
    this.position--;
    return false;
  }

  clear(): void {
    this.letters.fill(' ');
    this.position = 0;
  }
}
