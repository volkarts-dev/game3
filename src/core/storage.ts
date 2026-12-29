/** Read an object saved by `saveObject`. Blocked or damaged storage counts as empty. */
export function loadObject<T>(key: string): Record<string, T> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved as Record<string, T> : {};
  } catch {
    return {};
  }
}

/** Keep an object in this browser. In private mode or with full storage it only lasts until the page is closed. */
export function saveObject(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: the caller still has the value.
  }
}
