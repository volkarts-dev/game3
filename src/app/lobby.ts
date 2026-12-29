import type { Input, MenuInput } from '../input/input';
import { TOUCH } from '../input/touch';

const LAP_CHOICES = [1, 3, 5, 10, 20];
const MAX_PLAYERS = 4;

/** Who plays, on which device, and for how many laps. */
export class Lobby {
  /** Input device per player slot. */
  players: string[] = [];
  /** Names that players entered since they joined. */
  private names = new Map<string, string>();
  private lapChoice = 2;

  get laps(): number {
    return LAP_CHOICES[this.lapChoice];
  }

  nextLapChoice(): void {
    this.lapChoice = (this.lapChoice + 1) % LAP_CHOICES.length;
  }

  /** Three letters, or empty for a player who has not entered any since joining. */
  nameOf(device: string): string {
    return this.names.get(device) ?? '';
  }

  setName(device: string, name: string): void {
    this.names.set(device, name);
  }

  joinByTouch(): void {
    if (!this.players.includes(TOUCH) && this.players.length < MAX_PLAYERS) this.players.push(TOUCH);
  }

  get hasTouch(): boolean {
    return this.players.includes(TOUCH);
  }

  update(m: MenuInput, input: Input, onJoin: (count: number) => void): void {
    this.players = this.players.filter((p) => !m.brake.includes(p));
    for (const device of m.accelerate) {
      if (this.players.includes(device) || this.players.length >= MAX_PLAYERS) continue;
      this.players.push(device);
      onJoin(this.players.length);
    }
    // Someone who goes on with the keyboard after a touch session starts afresh.
    if (!input.touch.preferred) this.players = this.players.filter((p) => p !== TOUCH);
    // A pad that was unplugged gives its slot back.
    this.players = this.players.filter((p) => input.connected(p));
    // Whoever takes a free place may be someone else.
    for (const device of [...this.names.keys()]) if (!this.players.includes(device)) this.names.delete(device);
    const [first] = this.players;
    if (m.left.includes(first)) this.lapChoice = Math.max(0, this.lapChoice - 1);
    if (m.right.includes(first)) this.lapChoice = Math.min(LAP_CHOICES.length - 1, this.lapChoice + 1);
  }
}
