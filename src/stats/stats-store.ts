import { loadObject, saveObject } from '../core/storage';
import { readStats, type TrackStats } from './track-stats';

const KEY = 'backyard-rc:track-stats';

/** Track statistics by track name, kept in this browser. */
export class StatsStore {
  private all = loadObject<TrackStats>(KEY);

  get(track: string): TrackStats {
    return readStats(this.all[track]);
  }

  set(track: string, stats: TrackStats): void {
    this.all[track] = stats;
    saveObject(KEY, this.all);
  }
}
