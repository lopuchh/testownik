import { useEffect, useMemo, useRef, useState } from 'react';
import { AnswerList } from '../components/AnswerList';
import { digitIndex, useKeyboard } from '../components/useKeyboard';
import type { ExamState } from '../lib/exam';
import { formatDuration } from '../lib/format';
import { toggleSelection } from '../lib/grading';
import type { QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  exam: ExamState;
  onChange: (exam: ExamState) => void;
  onFinish: (exam: ExamState) => void;
  onAbort: () => void;
}

export function ExamScreen({ bank, exam, onChange, onFinish, onAbort }: Props) {
  const byId = useMemo(() => new Map(bank.questions.map((q) => [q.id, q])), [bank]);
  const [now, setNow] = useState(Date.now());
  const finishedRef = useRef(false);

  const finish = (state: ExamState) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish(state);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = exam.deadline !== null ? exam.deadline - now : null;
  useEffect(() => {
    if (remaining !== null && remaining <= 0) finish(exam);
  });

  const total = exam.questionIds.length;
  const id = exam.questionIds[exam.index];
  const question = byId.get(id);
  const selected = exam.selections[id] ?? [];
  const order = exam.orders[id] ?? [];
  const mode: 'radio' | 'checkbox' = exam.settings.showMultiHint && question && !question.multi ? 'radio' : 'checkbox';
  const unanswered = exam.questionIds.filter((q) => (exam.selections[q] ?? []).length === 0).length;
  const isLast = exam.index === total - 1;

  const goTo = (index: number) => {
    if (index < 0 || index >= total) return;
    onChange({ ...exam, index });
    window.scrollTo({ top: 0 });
  };

  const toggle = (index: number) => {
    onChange({ ...exam, selections: { ...exam.selections, [id]: toggleSelection(selected, index, mode === 'radio') } });
  };

  const askFinish = () => {
    const message =
      unanswered > 0
        ? `Zakończyć egzamin? Bez odpowiedzi: ${unanswered} z ${total}.`
        : 'Zakończyć egzamin i zobaczyć wynik?';
    if (window.confirm(message)) finish(exam);
  };

  const abort = () => {
    if (window.confirm('Przerwać egzamin? Odpowiedzi nie zostaną zapisane.')) onAbort();
  };

  useKeyboard((event) => {
    const digit = digitIndex(event);
    if (digit !== null) {
      if (digit < order.length) toggle(order[digit]);
      return true;
    }
    if (event.key === 'Enter') {
      if (isLast) askFinish();
      else goTo(exam.index + 1);
      return true;
    }
    if (event.key === 'ArrowRight') {
      goTo(exam.index + 1);
      return true;
    }
    if (event.key === 'ArrowLeft') {
      goTo(exam.index - 1);
      return true;
    }
    return false;
  });

  if (!question) return null;

  return (
    <div className="screen exam">
      <div className="learn-top">
        <button type="button" className="link-button back" onClick={abort}>
          ← Przerwij
        </button>
        {remaining !== null ? (
          <span className={`timer ${remaining < 60_000 ? 'timer-low' : ''}`} aria-live="off">
            ⏱ {formatDuration(remaining + 999)}
          </span>
        ) : (
          <span className="muted small">⏱ {formatDuration(now - exam.startedAt)}</span>
        )}
      </div>

      <nav className="exam-nav" aria-label="Pytania egzaminu">
        {exam.questionIds.map((qid, i) => (
          <button
            key={qid}
            type="button"
            className={`dot ${i === exam.index ? 'is-current' : ''} ${(exam.selections[qid] ?? []).length > 0 ? 'is-answered' : ''}`}
            onClick={() => goTo(i)}
            aria-label={`Pytanie ${i + 1}`}
            aria-current={i === exam.index}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <article className="card question-card">
        <p className="muted small">
          Pytanie {exam.index + 1} z {total}
        </p>
        <p className="question-text">{question.text}</p>
        {exam.settings.showMultiHint && question.multi && <p className="hint">Zaznacz wszystkie poprawne odpowiedzi.</p>}
        <AnswerList question={question} order={order} selected={selected} mode={mode} onToggle={toggle} />
        <p className="question-meta">
          Pytanie nr {question.number} w bazie · linia {question.line}
        </p>
      </article>

      <div className="actionbar">
        <div className="button-row">
          <button type="button" className="btn" onClick={() => goTo(exam.index - 1)} disabled={exam.index === 0}>
            ← Poprzednie
          </button>
          {isLast ? (
            <button type="button" className="btn btn-primary" onClick={askFinish}>
              Zakończ egzamin
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => goTo(exam.index + 1)}>
              Następne →
            </button>
          )}
        </div>
        {!isLast && (
          <button type="button" className="link-button finish-link" onClick={askFinish}>
            Zakończ teraz ({total - unanswered}/{total} z odpowiedzią)
          </button>
        )}
      </div>
    </div>
  );
}
