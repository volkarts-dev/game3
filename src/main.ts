import { Game } from './app/game';

try {
  const game = new Game(document.querySelector<HTMLCanvasElement>('#game')!);
  game.start();
  if (import.meta.env.DEV) Object.assign(window, { game });
} catch (error) {
  console.error(error);
  document.querySelector<HTMLElement>('#error')!.hidden = false;
}
