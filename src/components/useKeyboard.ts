import { useEffect, useRef } from 'react';

/**
 * Globalne skróty klawiszowe. Ignoruje zdarzenia z pól tekstowych i z modyfikatorami.
 * Handler zwraca true, jeśli obsłużył klawisz (wtedy blokujemy domyślną akcję,
 * np. „kliknięcie” przycisku z fokusem po naciśnięciu Enter).
 */
export function useKeyboard(handler: (event: KeyboardEvent) => boolean, enabled = true): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const listener = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (handlerRef.current(event)) event.preventDefault();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [enabled]);
}

/** Klawisz 1–9 → indeks 0–8, w przeciwnym razie null. */
export function digitIndex(event: KeyboardEvent): number | null {
  if (/^[1-9]$/.test(event.key)) return Number(event.key) - 1;
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
  return match ? Number(match[1]) - 1 : null;
}
