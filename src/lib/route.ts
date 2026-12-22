import { useSyncExternalStore } from 'react';

export type Page = 'home' | 'chat' | 'lite' | 'first-aid' | 'health' | 'privacy';
export type Route = { page: Page; detail: string };

// Older links (#chat-page, #chatpage, #dashboard) keep working.
const PAGES: Record<string, Page> = {
  chat: 'chat',
  'chat-page': 'chat',
  chatpage: 'chat',
  'low-resources': 'lite',
  'first-aid': 'first-aid',
  dashboard: 'health',
  privacy: 'privacy',
};

export function parseHash(hash: string): Route {
  const [name, detail = ''] = hash.replace(/^#/, '').split('/');
  return { page: Object.hasOwn(PAGES, name) ? PAGES[name] : 'home', detail };
}

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash);
