import { questionHash } from './hash';
import type { Answer, ParseResult, ParseWarning, Question } from './types';

const ANSWER_RE = /^\s*\[([xX ])\](.*)$/;

interface RawLine {
  line: number;
  text: string;
}

/**
 * Parsuje plik z pytaniami.
 *
 * - Opcjonalna pierwsza linia `# Nazwa` to nazwa bazy.
 * - Pytania są oddzielone co najmniej jedną pustą linią.
 * - Linie przed pierwszą odpowiedzią tworzą treść pytania.
 * - Odpowiedzi zaczynają się od `[x]`, `[X]` lub `[ ]`.
 * - Linia bez znacznika po odpowiedzi jest kontynuacją poprzedniej odpowiedzi.
 * - Linie zaczynające się od `//` są ignorowane.
 */
export function parseQuestions(raw: string): ParseResult {
  const content = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const lines = content.split(/\r\n|\r|\n/);

  let name: string | null = null;
  let seenContent = false;
  const questions: Question[] = [];
  const warnings: ParseWarning[] = [];
  const seenIds = new Map<string, number>();
  let block: RawLine[] = [];

  const flush = () => {
    if (block.length > 0) {
      processBlock(block, questions, warnings, seenIds);
      block = [];
    }
  };

  lines.forEach((text, index) => {
    const lineNo = index + 1;
    const trimmed = text.trim();
    if (trimmed.startsWith('//')) return;
    if (trimmed === '') {
      flush();
      return;
    }
    if (!seenContent && trimmed.startsWith('#')) {
      seenContent = true;
      const header = trimmed.replace(/^#+/, '').trim();
      name = header === '' ? null : header;
      return;
    }
    seenContent = true;
    block.push({ line: lineNo, text });
  });
  flush();

  return { name, questions, warnings };
}

function processBlock(
  block: RawLine[],
  questions: Question[],
  warnings: ParseWarning[],
  seenIds: Map<string, number>,
): void {
  const startLine = block[0].line;
  const textLines: string[] = [];
  const answers: (Answer & { line: number })[] = [];

  for (const { line, text } of block) {
    const match = ANSWER_RE.exec(text);
    if (match) {
      answers.push({ correct: match[1] !== ' ', text: match[2].trim(), line });
    } else if (answers.length === 0) {
      textLines.push(text.trim());
    } else {
      const last = answers[answers.length - 1];
      last.text = last.text === '' ? text.trim() : `${last.text}\n${text.trim()}`;
    }
  }

  const problems: string[] = [];
  if (textLines.length === 0) problems.push('brak treści pytania');
  if (answers.length < 2) {
    problems.push(`za mało odpowiedzi (${answers.length}, wymagane co najmniej 2)`);
  }
  if (answers.length > 0 && !answers.some((a) => a.correct)) {
    problems.push('brak poprawnej odpowiedzi [x]');
  }
  const empty = answers.find((a) => a.text === '');
  if (empty) problems.push(`pusta odpowiedź w linii ${empty.line}`);

  if (problems.length > 0) {
    const preview = textLines.join(' ').slice(0, 60);
    warnings.push({
      line: startLine,
      message: `Pominięto pytanie${preview ? ` „${preview}${preview.length >= 60 ? '…' : ''}”` : ''}: ${problems.join('; ')}.`,
    });
    return;
  }

  const text = textLines.join('\n');
  const cleanAnswers: Answer[] = answers.map(({ text: t, correct }) => ({ text: t, correct }));
  let id = questionHash(text, cleanAnswers);
  const duplicateOf = seenIds.get(id);
  if (duplicateOf !== undefined) {
    warnings.push({
      line: startLine,
      message: `Pytanie jest duplikatem pytania z linii ${duplicateOf} (zostało zachowane).`,
    });
    let suffix = 2;
    while (seenIds.has(`${id}~${suffix}`)) suffix++;
    id = `${id}~${suffix}`;
  }
  seenIds.set(id, startLine);

  questions.push({
    id,
    number: questions.length + 1,
    line: startLine,
    text,
    answers: cleanAnswers,
    multi: cleanAnswers.filter((a) => a.correct).length > 1,
  });
}
