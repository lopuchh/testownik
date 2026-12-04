import { useMemo, useState } from 'react';
import { NumberField, ScreenHeader, Toggle } from '../components/ui';
import { countLabel } from '../lib/format';
import { createLearnState, normalizeLearnSettings, type LearnSettings } from '../lib/learn';
import { answerOrder, defaultRng } from '../lib/random';
import {
  clearStats,
  loadLearnSession,
  loadSettings,
  loadStats,
  saveLearnSession,
  saveSettings,
  type LearnKind,
  type ReviewTop,
} from '../lib/storage';
import { questionsWithMistakes } from '../lib/stats';
import type { QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  kind: LearnKind;
  onBack: () => void;
  onStarted: () => void;
}

export function LearnSetupScreen({ bank, kind, onBack, onStarted }: Props) {
  const initial = useMemo(() => loadSettings(bank), [bank]);
  const [learn, setLearn] = useState<LearnSettings>(initial.learn);
  const [reviewTop, setReviewTop] = useState<ReviewTop>(initial.reviewTop);
  const [statsVersion, setStatsVersion] = useState(0);
  // statsVersion wymusza ponowny odczyt po wyzerowaniu statystyk
  const stats = useMemo(() => loadStats(bank.id), [bank, statsVersion]);
  const mistakes = useMemo(() => questionsWithMistakes(bank.questions, stats), [bank, stats]);

  const update = (patch: Partial<LearnSettings>) => setLearn((s) => normalizeLearnSettings({ ...s, ...patch }));

  const selectedIds =
    kind === 'learn'
      ? bank.questions.map((q) => q.id)
      : mistakes.slice(0, reviewTop === 'all' ? mistakes.length : reviewTop).map((q) => q.id);

  const start = () => {
    if (selectedIds.length === 0) return;
    if (loadLearnSession(bank) && !window.confirm('Masz niezakończoną sesję w tej bazie. Rozpocząć nową i porzucić poprzednią?')) {
      return;
    }
    const settings = normalizeLearnSettings(learn);
    saveSettings(bank.id, { ...loadSettings(bank), learn: settings, reviewTop });
    const state = createLearnState(selectedIds, settings, defaultRng);
    const current = bank.questions.find((q) => q.id === state.currentId);
    saveLearnSession(bank.id, {
      version: 1,
      kind,
      state,
      order: current ? answerOrder(current.answers.length, settings.shuffleAnswers, defaultRng) : [],
      elapsedMs: 0,
      savedAt: Date.now(),
    });
    onStarted();
  };

  const resetStats = () => {
    if (!window.confirm(`Wyzerować statystyki błędów dla bazy „${bank.name}”? Tej operacji nie da się cofnąć.`)) return;
    clearStats(bank.id);
    setStatsVersion((v) => v + 1);
  };

  const topOptions: { value: ReviewTop; label: string }[] = [
    { value: 10, label: 'Top 10' },
    { value: 20, label: 'Top 20' },
    { value: 'all', label: `Wszystkie (${mistakes.length})` },
  ];

  return (
    <div className="screen">
      <ScreenHeader
        title={kind === 'learn' ? 'Nauka' : 'Powtórka błędów'}
        subtitle={bank.name}
        onBack={onBack}
        backLabel="Baza"
      />

      {kind === 'review' && (
        <section className="card">
          <h2>Pytania do powtórki</h2>
          {mistakes.length === 0 ? (
            <p className="muted">Brak pytań z błędami. Błędy z nauki i egzaminów zapisują się automatycznie.</p>
          ) : (
            <>
              <p className="muted">
                {countLabel(mistakes.length, 'pytanie', 'pytania', 'pytań')} z błędami, posortowane według liczby pomyłek.
              </p>
              <div className="segmented" role="radiogroup" aria-label="Ile pytań">
                {topOptions.map((o) => (
                  <button
                    key={String(o.value)}
                    type="button"
                    role="radio"
                    aria-checked={reviewTop === o.value}
                    className={reviewTop === o.value ? 'is-active' : ''}
                    onClick={() => setReviewTop(o.value)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <ol className="mistake-preview">
                {mistakes.slice(0, 5).map((q) => (
                  <li key={q.id}>
                    <span className="badge badge-bad">{stats.mistakes[q.id]}×</span> <span className="clamp">{q.text}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          <button type="button" className="btn btn-danger-ghost" onClick={resetStats} disabled={mistakes.length === 0}>
            Wyzeruj statystyki błędów
          </button>
        </section>
      )}

      <section className="card settings">
        <h2>Ustawienia powtórek</h2>
        <NumberField
          label="Powtórzeń do opanowania"
          hint="Tyle razy trzeba poprawnie odpowiedzieć na pytanie."
          value={learn.initialRepetitions}
          min={1}
          max={20}
          onChange={(v) => update({ initialRepetitions: v })}
        />
        <NumberField
          label="Dodatkowe powtórzenia po błędzie"
          hint="O tyle rośnie licznik pytania po złej odpowiedzi."
          value={learn.wrongPenalty}
          min={0}
          max={20}
          onChange={(v) => update({ wrongPenalty: v })}
        />
        <NumberField
          label="Maksymalna liczba powtórzeń"
          hint="Górny limit licznika pytania."
          value={learn.maxRepetitions}
          min={learn.initialRepetitions}
          max={50}
          onChange={(v) => update({ maxRepetitions: v })}
        />
        <NumberField
          label="Szybki powrót po błędzie"
          hint="Błędne pytanie wraca po tylu innych pytaniach (0 = wyłączone)."
          value={learn.quickReturnDistance}
          min={0}
          max={50}
          onChange={(v) => update({ quickReturnDistance: v })}
        />
        <Toggle
          label="Pokazuj pytania wielokrotnego wyboru"
          hint="Radio dla jednej poprawnej, checkboxy z dopiskiem dla kilku. Wyłączone: zawsze checkboxy, bez wskazówki."
          checked={learn.showMultiHint}
          onChange={(v) => update({ showMultiHint: v })}
        />
        <Toggle label="Tasuj kolejność odpowiedzi" checked={learn.shuffleAnswers} onChange={(v) => update({ shuffleAnswers: v })} />
      </section>

      <div className="actionbar">
        <button type="button" className="btn btn-primary btn-wide" onClick={start} disabled={selectedIds.length === 0}>
          Start · {countLabel(selectedIds.length, 'pytanie', 'pytania', 'pytań')}
        </button>
      </div>
    </div>
  );
}
