import { useMemo, useState } from 'react';
import { AnswerList } from '../components/AnswerList';
import { ScreenHeader } from '../components/ui';
import { gradeExam, type ExamState } from '../lib/exam';
import { formatDuration } from '../lib/format';
import type { QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  exam: ExamState;
  onBack: () => void;
  onNew: () => void;
}

export function ExamResultScreen({ bank, exam, onBack, onNew }: Props) {
  const byId = useMemo(() => new Map(bank.questions.map((q) => [q.id, q])), [bank]);
  const result = useMemo(() => gradeExam(exam, byId), [exam, byId]);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const unanswered = result.items.filter((i) => !i.answered).length;
  const timedOut = exam.deadline !== null && exam.finishedAt !== null && exam.finishedAt >= exam.deadline;
  const items = result.items.map((item, i) => ({ item, position: i + 1 })).filter(({ item }) => !onlyWrong || !item.correct);

  return (
    <div className="screen">
      <ScreenHeader title="Wynik egzaminu" subtitle={bank.name} onBack={onBack} backLabel="Baza" />

      <section className={`card score ${result.percent >= 50 ? 'score-ok' : 'score-bad'}`}>
        <span className="big">{result.percent}%</span>
        <span>
          {result.correct} / {result.total} poprawnych
        </span>
        <span className="muted">
          Czas: {formatDuration(result.durationMs)}
          {timedOut ? ' (upłynął limit czasu)' : ''}
          {unanswered > 0 ? ` · bez odpowiedzi: ${unanswered}` : ''}
        </span>
      </section>

      <div className="segmented" role="radiogroup" aria-label="Filtr">
        <button type="button" role="radio" aria-checked={!onlyWrong} className={!onlyWrong ? 'is-active' : ''} onClick={() => setOnlyWrong(false)}>
          Wszystkie ({result.total})
        </button>
        <button type="button" role="radio" aria-checked={onlyWrong} className={onlyWrong ? 'is-active' : ''} onClick={() => setOnlyWrong(true)}>
          Błędne ({result.total - result.correct})
        </button>
      </div>

      <p className="legend muted small">
        <span className="legend-ok">zielone</span> – poprawne zaznaczone, <span className="legend-bad">czerwone</span> – zaznaczone
        błędnie, <span className="legend-missed">przerywane</span> – poprawne niezaznaczone.
      </p>

      <ol className="result-list">
        {items.map(({ item, position }) => {
          const question = byId.get(item.id)!;
          return (
            <li key={item.id} className={`card question-card result ${item.correct ? 'result-ok' : 'result-bad'}`}>
              <p className="muted small">
                <span className={`badge ${item.correct ? 'badge-ok' : 'badge-bad'}`}>{item.correct ? '✓ dobrze' : item.answered ? '✗ źle' : '— brak odpowiedzi'}</span>{' '}
                Pytanie {position} · nr {question.number} w bazie
              </p>
              <p className="question-text">{question.text}</p>
              <AnswerList
                question={question}
                order={exam.orders[item.id] ?? question.answers.map((_, i) => i)}
                selected={item.selected}
                mode={exam.settings.showMultiHint && !question.multi ? 'radio' : 'checkbox'}
                reveal
                disabled
              />
            </li>
          );
        })}
      </ol>

      <div className="actionbar">
        <div className="button-row">
          <button type="button" className="btn" onClick={onBack}>
            Wróć do bazy
          </button>
          <button type="button" className="btn btn-primary" onClick={onNew}>
            Nowy egzamin
          </button>
        </div>
      </div>
    </div>
  );
}
