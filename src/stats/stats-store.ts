import { NO_STATS, type TrackStats } from './track-stats';

const KEY = 'backyard-rc:track-stats';

/** Track statistics by track name, kept in this browser. */
export class StatsStore {
  private all: Record<string, TrackStats> = {};

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (saved && typeof saved === 'object') this.all = saved as Record<string, TrackStats>;
    } catch {
      // Storage is blocked or damaged: start empty.
    }
  }

  get(track: string): TrackStats {
    return { ...NO_STATS, ...this.all[track] };
  }

  set(track: string, stats: TrackStats): void {
    this.all[track] = stats;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.all));
    } catch {
      // Private mode or full storage: keep them until the page is closed.
    }
  }
}
