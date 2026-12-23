import { useSyncExternalStore } from 'react';

export type Page = 'home' | 'about-chat' | 'chat' | 'lite' | 'first-aid' | 'health' | 'privacy';
export type Route = { page: Page; detail: string };

// #chat-page introduces the chat; #chat, and the older #chatpage, is the chat itself.
const PAGES: Record<string, Page> = {
  chat: 'chat',
  'chat-page': 'about-chat',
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
