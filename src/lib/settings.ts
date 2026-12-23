import { useEffect } from 'react';
import { LANGUAGES } from '../../shared/languages.js';
import type { Page } from './route';
import { useStored } from './storage';

/** The phone's own language if we speak it. The simple version starts in Hindi, as it always has. */
function guessLanguage(lite: boolean) {
  for (const tag of navigator.languages ?? []) {
    const match = LANGUAGES.find(({ code }) => code !== 'en' && tag.toLowerCase().startsWith(code));
    if (match) return match.name;
  }
  return lite ? 'Hindi' : 'English';
}

export function useSettings(page: Page) {
  // The simple version stays on across first aid and records until the full chat or home page is opened.
  const [liteOn, setLiteOn] = useStored('sn.lite', false);
  const lite = page === 'lite' || (liteOn && page !== 'chat' && page !== 'about-chat' && page !== 'home');
  useEffect(() => setLiteOn(lite), [lite, setLiteOn]);

  const [chosen, setLanguage] = useStored<string | null>('sn.language', null);
  const [dark, setDark] = useStored('sn.dark', false);
  const [scale, setScale] = useStored('sn.scale', 1);
  const language = LANGUAGES.some(({ name }) => name === chosen) ? chosen! : guessLanguage(lite);
  useEffect(() => {
    if (lite && !chosen) setLanguage(language);
  }, [lite, chosen, language, setLanguage]);
  return { lite, language, setLanguage, dark, setDark, scale, setScale };
}

export type Settings = ReturnType<typeof useSettings>;
