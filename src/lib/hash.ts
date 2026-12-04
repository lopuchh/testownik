import type { Answer } from './types';

/** cyrb53 – szybki, 53-bitowy hash tekstu (wystarczający do identyfikacji pytań). */
export function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Białe znaki (także nowe linie) nie wpływają na tożsamość pytania. */
function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Identyfikator pytania. Zmiana treści, odpowiedzi albo oznaczenia poprawnej odpowiedzi
 * daje nowy identyfikator (pytanie traktowane jako nowe); zmiana samego formatowania – nie.
 */
export function questionHash(text: string, answers: readonly Answer[]): string {
  const payload =
    normalize(text) +
    '\u0001' +
    answers.map((a) => (a.correct ? '1' : '0') + normalize(a.text)).join('\u0002');
  return cyrb53(payload);
}
