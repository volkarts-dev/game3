import { loadObject, saveObject } from '../core/storage';

const KEY = 'backyard-rc:player-names';

/** Player names by input device, so whoever takes the same keys or gamepad again keeps the name. */
export class NameStore {
  private all = loadObject<string>(KEY);

  /** Up to three letters, or an empty string for a player without a name. */
  get(device: string): string {
    const name = this.all[device];
    return typeof name === 'string' && /^[A-Z ]{1,3}$/.test(name) ? name.trim() : '';
  }

  set(device: string, name: string): void {
    if (name) this.all[device] = name;
    else delete this.all[device];
    saveObject(KEY, this.all);
  }
}
