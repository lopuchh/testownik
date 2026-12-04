import { useDeferredValue, useMemo, useState } from 'react';
import { ScreenHeader, Toggle } from '../components/ui';
import { countLabel, searchKey } from '../lib/format';
import { loadStats } from '../lib/storage';
import type { QuestionBank } from '../lib/types';

const PAGE = 100;

export function BrowseScreen({ bank, onBack }: { bank: QuestionBank; onBack: () => void }) {
  const stats = useMemo(() => loadStats(bank.id), [bank]);
  const [query, setQuery] = useState('');
  const [onlyMistakes, setOnlyMistakes] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const deferredQuery = useDeferredValue(query);

  const index = useMemo(
    () => bank.questions.map((q) => ({ q, key: searchKey([q.text, ...q.answers.map((a) => a.text)].join(' ')) })),
    [bank],
  );

  const results = useMemo(() => {
    const words = searchKey(deferredQuery).split(' ').filter(Boolean);
    return index
      .filter(({ q, key }) => (!onlyMistakes || (stats.mistakes[q.id] ?? 0) > 0) && words.every((w) => key.includes(w)))
      .map(({ q }) => q);
  }, [index, deferredQuery, onlyMistakes, stats]);

  return (
    <div className="screen">
      <ScreenHeader title="Przeglądanie bazy" subtitle={bank.name} onBack={onBack} backLabel="Baza" />

      <div className="search card">
        <input
          type="search"
          placeholder="Szukaj w pytaniach i odpowiedziach…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE);
          }}
          aria-label="Szukaj"
        />
        <Toggle label="Tylko pytania z moimi błędami" checked={onlyMistakes} onChange={setOnlyMistakes} />
        <p className="muted small">Znaleziono: {countLabel(results.length, 'pytanie', 'pytania', 'pytań')}</p>
      </div>

      <ol className="browse-list">
        {results.slice(0, limit).map((q) => {
          const mistakes = stats.mistakes[q.id] ?? 0;
          return (
            <li key={q.id} className="card question-card">
              <p className="muted small browse-meta">
                <span>
                  Nr {q.number} · linia {q.line}
                  {q.multi ? ' · wielokrotnego wyboru' : ''}
                </span>
                <span className={`badge ${mistakes > 0 ? 'badge-bad' : ''}`}>Moje błędy: {mistakes}</span>
              </p>
              <p className="question-text">{q.text}</p>
              <ul className="browse-answers">
                {q.answers.map((a, i) => (
                  <li key={i} className={a.correct ? 'is-correct' : ''}>
                    <span aria-hidden="true">{a.correct ? '✓' : '·'}</span>
                    <span>
                      {a.text}
                      {a.correct && <span className="sr-only"> (poprawna)</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>

      {results.length > limit && (
        <button type="button" className="btn btn-wide" onClick={() => setLimit((l) => l + PAGE)}>
          Pokaż więcej ({results.length - limit})
        </button>
      )}
    </div>
  );
}
