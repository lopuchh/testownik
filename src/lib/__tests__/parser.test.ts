import { describe, expect, it } from 'vitest';
import { questionHash } from '../hash';
import { parseQuestions } from '../parser';

const SAMPLE = `# Moja baza

Pytanie pierwsze
w dwóch liniach
[ ] zła
[x] dobra
[ ] zła

// komentarz między pytaniami
Pytanie drugie
[x] dobra 1
  [X] dobra 2
[ ] zła
`;

describe('parseQuestions', () => {
  it('czyta nazwę bazy, treść wieloliniową i odpowiedzi', () => {
    const result = parseQuestions(SAMPLE);
    expect(result.name).toBe('Moja baza');
    expect(result.warnings).toEqual([]);
    expect(result.questions).toHaveLength(2);

    const [q1, q2] = result.questions;
    expect(q1.text).toBe('Pytanie pierwsze\nw dwóch liniach');
    expect(q1.answers.map((a) => a.correct)).toEqual([false, true, false]);
    expect(q1.answers[1].text).toBe('dobra');
    expect(q1.multi).toBe(false);
    expect(q1.number).toBe(1);
    expect(q1.line).toBe(3);

    expect(q2.multi).toBe(true);
    expect(q2.answers.map((a) => a.text)).toEqual(['dobra 1', 'dobra 2', 'zła']);
    expect(q2.number).toBe(2);
    expect(q2.line).toBe(10);
  });

  it('bez nagłówka zwraca name = null', () => {
    const result = parseQuestions('Pytanie\n[x] a\n[ ] b\n');
    expect(result.name).toBeNull();
    expect(result.questions).toHaveLength(1);
  });

  it('obsługuje CRLF, samo CR i BOM', () => {
    const crlf = '﻿# Baza\r\n\r\nPytanie\r\n[x] a\r\n[ ] b\r\n\r\nDrugie\r[ ] c\r[x] d';
    const result = parseQuestions(crlf);
    expect(result.name).toBe('Baza');
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].answers[0].text).toBe('a');
    expect(result.questions[1].answers[1].correct).toBe(true);
  });

  it('daje ten sam wynik dla LF i CRLF (te same identyfikatory)', () => {
    const lf = parseQuestions(SAMPLE);
    const crlf = parseQuestions(SAMPLE.replace(/\n/g, '\r\n'));
    expect(crlf.questions.map((q) => q.id)).toEqual(lf.questions.map((q) => q.id));
  });

  it('ignoruje komentarze także wewnątrz pytania', () => {
    const result = parseQuestions('Pytanie\n// to nie jest treść\n[x] a\n// ani to\n[ ] b');
    expect(result.questions[0].text).toBe('Pytanie');
    expect(result.questions[0].answers).toHaveLength(2);
  });

  it('komentarz nie rozdziela pytań – rozdziela tylko pusta linia', () => {
    const result = parseQuestions('A\n[x] 1\n[ ] 2\n// x\nB\n[x] 3\n[ ] 4');
    // „B” trafia jako kontynuacja odpowiedzi „2”, a odpowiedzi 3 i 4 – do tego samego pytania
    expect(result.questions).toHaveLength(1);
  });

  it('linia bez znacznika po odpowiedziach jest kontynuacją poprzedniej odpowiedzi', () => {
    const result = parseQuestions('Pytanie\n[x] początek\nciąg dalszy\n[ ] b');
    expect(result.questions[0].answers[0].text).toBe('początek\nciąg dalszy');
  });

  it('pomija błędne pytania i zgłasza ostrzeżenia z numerem linii', () => {
    const raw = [
      'Bez poprawnej', // 1
      '[ ] a', // 2
      '[ ] b', // 3
      '', // 4
      'Za mało odpowiedzi', // 5
      '[x] a', // 6
      '', // 7
      '[x] bez treści', // 8
      '[ ] b', // 9
      '', // 10
      'Dobre', // 11
      '[x] a', // 12
      '[ ] b', // 13
      '', // 14
      'Pusta odpowiedź', // 15
      '[x]', // 16
      '[ ] b', // 17
    ].join('\n');
    const result = parseQuestions(raw);
    expect(result.questions.map((q) => q.text)).toEqual(['Dobre']);
    expect(result.questions[0].number).toBe(1);
    expect(result.warnings.map((w) => w.line)).toEqual([1, 5, 8, 15]);
    expect(result.warnings[0].message).toContain('brak poprawnej odpowiedzi');
    expect(result.warnings[1].message).toContain('za mało odpowiedzi');
    expect(result.warnings[2].message).toContain('brak treści pytania');
    expect(result.warnings[3].message).toContain('pusta odpowiedź w linii 16');
  });

  it('pytanie z samą treścią (bez odpowiedzi) jest pomijane', () => {
    const result = parseQuestions('Samotna linia\n\nPytanie\n[x] a\n[ ] b');
    expect(result.questions).toHaveLength(1);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].line).toBe(1);
  });

  it('obsługuje dowolną liczbę odpowiedzi i spacje na początku linii', () => {
    const result = parseQuestions('Q\n   [ ] 1\n\t[x] 2\n [ ] 3\n[ ] 4\n[x] 5\n[ ] 6');
    expect(result.questions[0].answers).toHaveLength(6);
    expect(result.questions[0].multi).toBe(true);
  });

  it('duplikaty dostają unikalne identyfikatory i ostrzeżenie', () => {
    const block = 'Q\n[x] a\n[ ] b';
    const result = parseQuestions(`${block}\n\n${block}`);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].id).not.toBe(result.questions[1].id);
    expect(result.warnings[0].message).toContain('duplikatem');
  });

  it('identyfikator nie zależy od formatowania, ale zależy od treści i poprawności', () => {
    const a = parseQuestions('Pytanie  o coś\n[x] tak\n[ ] nie').questions[0].id;
    const b = parseQuestions('Pytanie\no coś\n[x]   tak \n[ ] nie').questions[0].id;
    const c = parseQuestions('Pytanie o coś\n[ ] tak\n[x] nie').questions[0].id;
    const d = parseQuestions('Pytanie o coś innego\n[x] tak\n[ ] nie').questions[0].id;
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
    expect(a).toBe(questionHash('Pytanie o coś', [
      { text: 'tak', correct: true },
      { text: 'nie', correct: false },
    ]));
  });

  it('pusty plik daje pustą bazę', () => {
    expect(parseQuestions('')).toEqual({ name: null, questions: [], warnings: [] });
  });
});
