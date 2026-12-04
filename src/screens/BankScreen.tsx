import { useMemo, useState } from 'react';
import { ProgressBar, ScreenHeader } from '../components/ui';
import { countLabel, formatDuration } from '../lib/format';
import { accuracy, progress } from '../lib/learn';
import { clearLearnSession, loadLearnSession, loadStats, type LearnKind } from '../lib/storage';
import { questionsWithMistakes } from '../lib/stats';
import type { QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  onBack: () => void;
  onContinue: () => void;
  onLearnSetup: (kind: LearnKind) => void;
  onExam: () => void;
  onBrowse: () => void;
}

export function BankScreen({ bank, onBack, onContinue, onLearnSetup, onExam, onBrowse }: Props) {
  const [session, setSession] = useState(() => loadLearnSession(bank));
  const mistakesCount = useMemo(() => questionsWithMistakes(bank.questions, loadStats(bank.id)).length, [bank]);
  const singleCount = bank.questions.filter((q) => !q.multi).length;
  const empty = bank.questions.length === 0;

  const restart = () => {
    if (!session) return;
    const kind = session.kind;
    clearLearnSession(bank.id);
    setSession(null);
    onLearnSetup(kind);
  };

  return (
    <div className="screen">
      <ScreenHeader
        title={bank.name}
        subtitle={`${countLabel(bank.questions.length, 'pytanie', 'pytania', 'pytań')} · ${singleCount} jednokrotnego, ${
          bank.questions.length - singleCount
        } wielokrotnego wyboru`}
        onBack={onBack}
        backLabel="Bazy"
      />

      {session && (
        <section className="card resume">
          <h2>Masz niezakończoną sesję</h2>
          <p className="muted">
            {session.kind === 'review' ? 'Powtórka błędów' : 'Nauka'} · opanowane {progress(session.state).mastered} /{' '}
            {progress(session.state).total} · {countLabel(session.state.answered, 'odpowiedź', 'odpowiedzi', 'odpowiedzi')} ·
            skuteczność {accuracy(session.state)}% · czas {formatDuration(session.elapsedMs)}
          </p>
          <ProgressBar value={progress(session.state).mastered} max={progress(session.state).total} />
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={onContinue}>
              Kontynuuj
            </button>
            <button type="button" className="btn" onClick={restart}>
              Zacznij od nowa
            </button>
          </div>
        </section>
      )}

      <div className="mode-grid">
        <button type="button" className="card mode" disabled={empty} onClick={() => onLearnSetup('learn')}>
          <span className="mode-title">Nauka</span>
          <span className="mode-desc">Powtórki do skutku – pytanie wraca, dopóki go nie opanujesz.</span>
        </button>
        <button type="button" className="card mode" disabled={empty} onClick={onExam}>
          <span className="mode-title">Egzamin</span>
          <span className="mode-desc">Losowe pytania bez podpowiedzi, wynik na końcu, opcjonalny limit czasu.</span>
        </button>
        <button type="button" className="card mode" disabled={empty} onClick={onBrowse}>
          <span className="mode-title">Przeglądanie bazy</span>
          <span className="mode-desc">Wszystkie pytania z poprawnymi odpowiedziami i wyszukiwarką.</span>
        </button>
        <button type="button" className="card mode" disabled={empty} onClick={() => onLearnSetup('review')}>
          <span className="mode-title">Powtórka błędów</span>
          <span className="mode-desc">
            {mistakesCount > 0
              ? `${countLabel(mistakesCount, 'pytanie', 'pytania', 'pytań')} z błędami – od najczęściej mylonych.`
              : 'Na razie brak błędów do powtórki.'}
          </span>
        </button>
      </div>

      {bank.warnings.length > 0 && (
        <details className="card warnings">
          <summary>
            Ostrzeżenia w pliku {bank.fileName} ({bank.warnings.length})
          </summary>
          <ul>
            {bank.warnings.map((w, i) => (
              <li key={i}>
                <strong>Linia {w.line}:</strong> {w.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
