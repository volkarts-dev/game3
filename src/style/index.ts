import { BACKYARD } from './backyard';
import { POLICE } from './police';
import type { Style } from './types';

const STYLES = new Map<string, Style>([['backyard', BACKYARD], ['police', POLICE]]);

/** The style named in a query string such as `?style=police`. Anything else gives the backyard. */
export const styleFrom = (query: string): Style => (
  STYLES.get((new URLSearchParams(query).get('style') ?? '').trim().toLowerCase()) ?? BACKYARD
);

/** The style of this page. It stays the same until the page is loaded with another address. */
export const STYLE = styleFrom(globalThis.location?.search ?? '');

export const trackName = (level: { name: string }, style = STYLE): string => style.trackNames[level.name] ?? level.name;
