type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> };

/**
 * On a phone, use the whole screen in landscape. Browsers only allow this from a touch, and iPhones do
 * not allow it at all; there the page keeps its normal size.
 */
export function goFullscreenOnTouch(target: HTMLElement, onExit: () => void): void {
  target.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || document.fullscreenElement || !document.fullscreenEnabled) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as LockableOrientation).lock?.('landscape'))
      .catch(() => { /* Refused: play in the page instead. */ });
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) onExit();
  });
}
