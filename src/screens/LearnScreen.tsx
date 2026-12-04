import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnswerList } from '../components/AnswerList';
import { ProgressBar } from '../components/ui';
import { digitIndex, useKeyboard } from '../components/useKeyboard';
import { formatDuration, plural } from '../lib/format';
import { isAnswerCorrect, toggleSelection } from '../lib/grading';
import { accuracy, answerCurrent, isFinished, progress } from '../lib/learn';
import { answerOrder, defaultRng } from '../lib/random';
import { addMistakes } from '../lib/stats';
import {
  clearLearnSession,
  loadLearnSession,
  loadStats,
  saveLearnSession,
  saveStats,
  type LearnKind,
  type LearnSession,
} from '../lib/storage';
import type { Question, QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  onExit: () => void;
  onRestart: (kind: LearnKind) => void;
}

interface View {
  id: string;
  order: number[];
}

export function LearnScreen({ bank, onExit, onRestart }: Props) {
  const byId = useMemo(() => new Map(bank.questions.map((q) => [q.id, q])), [bank]);
  const [session, setSession] = useState<LearnSession | null>(() => loadLearnSession(bank));
  const [view, setView] = useState<View | null>(() =>
    session && session.state.currentId ? { id: session.state.currentId, order: session.order } : null,
  );
  const [selected, setSelected] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ correct: boolean } | null>(null);
  const [summary, setSummary] = useState<LearnSession | null>(null);

  // Czas sesji: zapisany czas + bieżący odcinek (przerwy przy ukrytej karcie nie są liczone).
  const segmentStart = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const onVisibility = () => {
      if (document.hidden) {
        setSession((s) => {
          if (!s || summary) return s;
          const next = { ...s, elapsedMs: s.elapsedMs + (Date.now() - segmentStart.current) };
          if (!isFinished(next.state)) saveLearnSession(bank.id, next);
          return next;
        });
      }
      segmentStart.current = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [bank.id, summary]);

  const question: Question | undefined = view ? byId.get(view.id) : undefined;
  const settings = session?.state.settings;
  const mode: 'radio' | 'checkbox' = settings?.showMultiHint && question && !question.multi ? 'radio' : 'checkbox';

  const toggle = useCallback(
    (index: number) => {
      if (feedback) return;
      setSelected((s) => toggleSelection(s, index, mode === 'radio'));
    },
    [feedback, mode],
  );

  const check = () => {
    if (!session || !question || feedback || selected.length === 0) return;
    const correct = isAnswerCorrect(question, selected);
    const nextState = answerCurrent(session.state, correct, defaultRng);
    const nextQuestion = nextState.currentId ? byId.get(nextState.currentId) : undefined;
    const now2 = Date.now();
    const next: LearnSession = {
      ...session,
      state: nextState,
      order: nextQuestion ? answerOrder(nextQuestion.answers.length, nextState.settings.shuffleAnswers, defaultRng) : [],
      elapsedMs: session.elapsedMs + (now2 - segmentStart.current),
    };
    segmentStart.current = now2;
    setSession(next);
    if (isFinished(nextState)) clearLearnSession(bank.id);
    else saveLearnSession(bank.id, next);
    if (!correct) saveStats(bank.id, addMistakes(loadStats(bank.id), [question.id]));
    setFeedback({ correct });
  };

  const goNext = () => {
    if (!session || !feedback) return;
    if (isFinished(session.state) || !session.state.currentId) {
      setSummary(session);
      return;
    }
    setView({ id: session.state.currentId, order: session.order });
    setSelected([]);
    setFeedback(null);
    window.scrollTo({ top: 0 });
  };

  useKeyboard((event) => {
    if (summary || !view) return false;
    const digit = digitIndex(event);
    if (digit !== null) {
      if (digit < view.order.length && !feedback) toggle(view.order[digit]);
      return true;
    }
    if (event.key === 'Enter') {
      if (feedback) goNext();
      else check();
      return true;
    }
    return false;
  });

  if (summary) return <LearnSummary bank={bank} session={summary} onExit={onExit} onRestart={() => onRestart(summary.kind)} />;

  if (!session || !view || !question || !settings) {
    return (
      <div className="screen">
        <div className="card">
          <p>Nie znaleziono sesji nauki dla tej bazy.</p>
          <button type="button" className="btn" onClick={onExit}>
            Wróć do bazy
          </button>
        </div>
      </div>
    );
  }

  const p = progress(session.state);
  const elapsed = session.elapsedMs + Math.max(0, now - segmentStart.current);
  const counter = session.state.counters[question.id];

  return (
    <div className="screen learn">
      <div className="learn-top">
        <button type="button" className="link-button back" onClick={onExit}>
          ← Przerwij
        </button>
        <span className="muted small">{session.kind === 'review' ? 'Powtórka błędów' : 'Nauka'} · {bank.name}</span>
      </div>

      <div className="session-stats">
        <ProgressBar value={p.mastered} max={p.total} label="Opanowane pytania" />
        <div className="stat-row">
          <span>
            Opanowane <strong>{p.mastered}</strong> / {p.total}
          </span>
          <span>
            Odp. <strong>{session.state.answered}</strong>
          </span>
          <span className="ok-text">✓ {session.state.correct}</span>
          <span className="bad-text">✗ {session.state.wrong}</span>
          <span>{accuracy(session.state)}%</span>
          <span>⏱ {formatDuration(elapsed)}</span>
        </div>
      </div>

      <article className="card question-card">
        <p className="question-text">{question.text}</p>
        {settings.showMultiHint && question.multi && <p className="hint">Zaznacz wszystkie poprawne odpowiedzi.</p>}
        <AnswerList
          question={question}
          order={view.order}
          selected={selected}
          mode={mode}
          reveal={feedback !== null}
          disabled={feedback !== null}
          onToggle={toggle}
        />
        <p className="question-meta">
          Pytanie nr {question.number} · linia {question.line} ·{' '}
          {counter === undefined ? 'opanowane ✓' : `do opanowania: ${counter}`}
        </p>
      </article>

      {feedback && (
        <div className={`feedback ${feedback.correct ? 'feedback-ok' : 'feedback-bad'}`} role="status">
          {feedback.correct ? 'Dobrze!' : 'Źle. Poprawne odpowiedzi są oznaczone na zielono.'}
        </div>
      )}

      <div className="actionbar">
        {feedback ? (
          <button type="button" className="btn btn-primary btn-wide" onClick={goNext} autoFocus>
            Dalej
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-wide" onClick={check} disabled={selected.length === 0}>
            Sprawdź
          </button>
        )}
      </div>
    </div>
  );
}

function LearnSummary({ bank, session, onExit, onRestart }: { bank: QuestionBank; session: LearnSession; onExit: () => void; onRestart: () => void }) {
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  const worst = Object.entries(session.state.mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .flatMap(([id, n]) => {
      const q = byId.get(id);
      return q ? [{ q, n }] : [];
    });

  return (
    <div className="screen">
      <div className="screen-header">
        <h1>Sesja zakończona</h1>
        <p className="muted">
          {session.kind === 'review' ? 'Powtórka błędów' : 'Nauka'} · {bank.name} — wszystkie pytania opanowane.
        </p>
      </div>
      <section className="card summary-grid">
        <div>
          <span className="big">{formatDuration(session.elapsedMs)}</span>
          <span className="muted">czas</span>
        </div>
        <div>
          <span className="big">{accuracy(session.state)}%</span>
          <span className="muted">skuteczność</span>
        </div>
        <div>
          <span className="big">{session.state.answered}</span>
          <span className="muted">{plural(session.state.answered, 'odpowiedź', 'odpowiedzi', 'odpowiedzi')}</span>
        </div>
        <div>
          <span className="big">{session.state.wrong}</span>
          <span className="muted">błędów</span>
        </div>
      </section>

      <section className="card">
        <h2>Najczęstsze pomyłki</h2>
        {worst.length === 0 ? (
          <p className="muted">Bez ani jednej pomyłki. Brawo!</p>
        ) : (
          <ol className="mistake-preview">
            {worst.map(({ q, n }) => (
              <li key={q.id}>
                <span className="badge badge-bad">{n}×</span> <span className="clamp">{q.text}</span>{' '}
                <span className="muted small">(nr {q.number})</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="actionbar">
        <div className="button-row">
          <button type="button" className="btn" onClick={onExit}>
            Wróć do bazy
          </button>
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            Jeszcze raz
          </button>
        </div>
      </div>
    </div>
  );
}
