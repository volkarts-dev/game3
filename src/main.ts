import { Game } from './app/game';
import { css } from './art/palette';
import { STYLE } from './style';

if (STYLE.police) {
  // The page itself is written for the default style.
  document.title = 'Police RC';
  document.querySelector('#game')!.ariaLabel = 'Police RC, a top-down cart racer for 1 to 4 players';
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = css(STYLE.background);
  for (const page of [document.documentElement, document.body]) page.style.background = css(STYLE.background);
}

try {
  const game = new Game(document.querySelector<HTMLCanvasElement>('#game')!);
  game.start();
  if (import.meta.env.DEV) Object.assign(window, { game });
} catch (error) {
  console.error(error);
  document.querySelector<HTMLElement>('#error')!.hidden = false;
}
