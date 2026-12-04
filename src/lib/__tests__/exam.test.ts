import { describe, expect, it } from 'vitest';
import { createExam, finishExam, gradeExam, normalizeExamSettings } from '../exam';
import { isAnswerCorrect, toggleSelection } from '../grading';
import { parseQuestions } from '../parser';
import { answerOrder, seededRng, shuffle } from '../random';
import { addMistakes, questionsWithMistakes } from '../stats';

const BANK = parseQuestions(
  Array.from({ length: 12 }, (_, i) => `Pytanie ${i + 1}\n[x] dobra\n[ ] zła\n${i % 3 === 0 ? '[x] też dobra\n' : ''}`).join('\n'),
).questions;

describe('isAnswerCorrect', () => {
  const single = BANK[1];
  const multi = BANK[0];
  it('wymaga dokładnej zgodności zbiorów', () => {
    expect(isAnswerCorrect(single, [0])).toBe(true);
    expect(isAnswerCorrect(single, [0, 1])).toBe(false);
    expect(isAnswerCorrect(single, [])).toBe(false);
    expect(isAnswerCorrect(multi, [0, 2])).toBe(true);
    expect(isAnswerCorrect(multi, [2, 0])).toBe(true);
    expect(isAnswerCorrect(multi, [0])).toBe(false); // bez punktów częściowych
  });
});

describe('toggleSelection', () => {
  it('checkbox dodaje i usuwa, radio zastępuje', () => {
    expect(toggleSelection([], 1, false)).toEqual([1]);
    expect(toggleSelection([1, 2], 1, false)).toEqual([2]);
    expect(toggleSelection([1], 2, true)).toEqual([2]);
  });
});

describe('random helpers', () => {
  it('shuffle zachowuje elementy', () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng(1)).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('answerOrder bez tasowania to kolejność naturalna', () => {
    expect(answerOrder(4, false, seededRng(1))).toEqual([0, 1, 2, 3]);
    expect(answerOrder(4, true, seededRng(1)).sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('egzamin', () => {
  it('normalizeExamSettings ogranicza liczbę pytań do rozmiaru bazy', () => {
    expect(normalizeExamSettings({ questionCount: 100 }, 12).questionCount).toBe(12);
    expect(normalizeExamSettings({ questionCount: 0 }, 12).questionCount).toBe(1);
    expect(normalizeExamSettings({ timeLimitMinutes: -5 }, 12).timeLimitMinutes).toBe(0);
  });

  it('losuje pytania bez powtórzeń i ustawia termin', () => {
    const settings = normalizeExamSettings({ questionCount: 10, timeLimitMinutes: 2 }, BANK.length);
    const exam = createExam(BANK, settings, seededRng(3), 1000);
    expect(exam.questionIds).toHaveLength(10);
    expect(new Set(exam.questionIds).size).toBe(10);
    expect(exam.deadline).toBe(1000 + 120_000);
    for (const id of exam.questionIds) {
      const q = BANK.find((b) => b.id === id)!;
      expect([...exam.orders[id]].sort()).toEqual(q.answers.map((_, i) => i));
    }
  });

  it('ocenia wynik i liczy czas; po terminie czas nie przekracza limitu', () => {
    const settings = normalizeExamSettings({ questionCount: 4, timeLimitMinutes: 1 }, BANK.length);
    let exam = createExam(BANK, settings, seededRng(9), 0);
    const byId = new Map(BANK.map((q) => [q.id, q]));
    const [a, b, c] = exam.questionIds;
    const qa = byId.get(a)!;
    exam = {
      ...exam,
      selections: {
        [a]: qa.answers.flatMap((x, i) => (x.correct ? [i] : [])),
        [b]: [1],
        [c]: [],
      },
    };
    exam = finishExam(exam, 999_999);
    const result = gradeExam(exam, byId);
    expect(result.total).toBe(4);
    expect(result.correct).toBe(1);
    expect(result.percent).toBe(25);
    expect(result.durationMs).toBe(60_000);
    expect(result.items.filter((i) => !i.answered)).toHaveLength(2);
  });
});

describe('statystyki błędów', () => {
  it('sumuje błędy i sortuje malejąco', () => {
    let stats = addMistakes({ mistakes: {} }, [BANK[2].id, BANK[5].id]);
    stats = addMistakes(stats, [BANK[5].id]);
    const list = questionsWithMistakes(BANK, stats);
    expect(list.map((q) => q.number)).toEqual([6, 3]);
  });
});
