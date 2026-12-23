import { useCallback, useEffect, useRef, useState } from 'react';

/** Load a list once, keep its error next to it, and let the caller update it in place. */
export function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState('');
  const loadRef = useRef(load);

  const reload = useCallback(() => {
    setError('');
    loadRef.current().then(setItems, (problem: Error) => setError(problem.message));
  }, []);
  useEffect(reload, [reload]);

  const update = useCallback((change: (items: T[]) => T[]) => setItems((current) => change(current ?? [])), []);
  /** Run an action on the server; show its error instead of throwing. */
  const attempt = useCallback(async (action: () => Promise<void>) => {
    setError('');
    try {
      await action();
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    }
  }, []);

  return { items, error, reload, update, attempt };
}

export type List<T> = ReturnType<typeof useList<T>>;
