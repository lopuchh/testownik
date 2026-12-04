import { useMemo } from 'react';
import { countLabel } from '../lib/format';
import { progress } from '../lib/learn';
import { loadLearnSession, loadStats } from '../lib/storage';
import type { QuestionBank } from '../lib/types';

interface Props {
  banks: QuestionBank[];
  onOpen: (bankId: string) => void;
}

export function HomeScreen({ banks, onOpen }: Props) {
  const info = useMemo(
    () =>
      new Map(
        banks.map((bank) => {
          const session = loadLearnSession(bank);
          const stats = loadStats(bank.id);
          const withMistakes = bank.questions.filter((q) => (stats.mistakes[q.id] ?? 0) > 0).length;
          return [bank.id, { session, withMistakes }];
        }),
      ),
    [banks],
  );

  return (
    <div className="screen">
      <div className="screen-header">
        <h1>Wybierz bazę pytań</h1>
        <p className="muted">Bazy to pliki .txt z folderu questions/.</p>
      </div>

      {banks.length === 0 && (
        <div className="card">
          <p>
            Nie znaleziono żadnej bazy. Dodaj plik <code>.txt</code> do folderu <code>questions/</code> i przebuduj
            aplikację.
          </p>
        </div>
      )}

      <ul className="bank-list">
        {banks.map((bank) => {
          const { session, withMistakes } = info.get(bank.id)!;
          const p = session ? progress(session.state) : null;
          return (
            <li key={bank.id}>
              <button type="button" className="card bank-card" onClick={() => onOpen(bank.id)}>
                <span className="bank-name">{bank.name}</span>
                <span className="bank-meta">
                  {countLabel(bank.questions.length, 'pytanie', 'pytania', 'pytań')}
                  {withMistakes > 0 && <> · {countLabel(withMistakes, 'pytanie', 'pytania', 'pytań')} z błędami</>}
                  {bank.warnings.length > 0 && (
                    <span className="badge badge-warn">{countLabel(bank.warnings.length, 'ostrzeżenie', 'ostrzeżenia', 'ostrzeżeń')}</span>
                  )}
                </span>
                {p && session && (
                  <span className="bank-progress">
                    {session.kind === 'review' ? 'Powtórka błędów' : 'Nauka'} w toku: {p.mastered} / {p.total} opanowanych
                  </span>
                )}
                <span className="bank-file">{bank.fileName}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
