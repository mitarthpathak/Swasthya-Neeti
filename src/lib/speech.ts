import { useCallback, useEffect, useState } from 'react';

/** Remove Markdown marks so they are not read out. */
export function speakable(markdown: string) {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*(?:[-*+]|#{1,6}|>)[ \t]+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .trim();
}

/** Reads text aloud with the phone's own voices. Free, and offline on most Android phones. */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (supported) speechSynthesis.cancel();
    setSpeakingId(null);
  }, [supported]);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    (id: string, text: string, languageCode: string) => {
      if (!supported) return;
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(speakable(text));
      utterance.lang = `${languageCode}-IN`;
      const voices = speechSynthesis.getVoices();
      utterance.voice =
        voices.find((voice) => voice.lang.replace('_', '-') === utterance.lang) ??
        voices.find((voice) => voice.lang.startsWith(languageCode)) ??
        null;
      utterance.rate = 0.95;
      const finish = () => setSpeakingId((current) => (current === id ? null : current));
      utterance.onend = finish;
      utterance.onerror = finish;
      setSpeakingId(id);
      speechSynthesis.speak(utterance);
    },
    [supported],
  );

  return { supported, speakingId, speak, stop };
}
