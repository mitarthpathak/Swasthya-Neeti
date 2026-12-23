import { useEffect, useState } from 'react';
import { findLanguage } from '../../shared/languages.js';
import { en, type Copy } from './en';

export type { Copy };

// Each language is its own small file, fetched only when chosen.
const loaders: Record<string, () => Promise<{ copy: Copy }>> = {
  hi: () => import('./hi'),
  bn: () => import('./bn'),
  mr: () => import('./mr'),
  ta: () => import('./ta'),
  te: () => import('./te'),
  gu: () => import('./gu'),
  kn: () => import('./kn'),
  pa: () => import('./pa'),
  ml: () => import('./ml'),
};

const loaded: Record<string, Copy> = { en };

export const languageCode = (name: string) => findLanguage(name)?.code ?? 'en';

/** Interface text for a language. English shows until the file arrives. */
export function useCopy(language: string): Copy {
  const code = languageCode(language);
  const [, redraw] = useState(0);

  useEffect(() => {
    if (loaded[code]) return;
    let active = true;
    loaders[code]?.()
      .then(({ copy }) => {
        loaded[code] = copy;
        if (active) redraw((count) => count + 1);
      })
      .catch(() => {}); // Offline before this language was ever opened: stay in English.
    return () => {
      active = false;
    };
  }, [code]);

  return loaded[code] ?? en;
}

export function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
}
