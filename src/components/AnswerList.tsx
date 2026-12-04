import type { Question } from '../lib/types';

interface Props {
  question: Question;
  /** Kolejność wyświetlania (indeksy oryginalnych odpowiedzi). */
  order: readonly number[];
  selected: readonly number[];
  /** radio – jednokrotny wybór z widoczną wskazówką; checkbox – w pozostałych przypadkach. */
  mode: 'radio' | 'checkbox';
  /** Pokazuje ocenę: zielone/czerwone/przerywane obramowanie. */
  reveal?: boolean;
  disabled?: boolean;
  onToggle?: (index: number) => void;
}

export function AnswerList({ question, order, selected, mode, reveal = false, disabled = false, onToggle }: Props) {
  return (
    <div className="answers" role={mode === 'radio' ? 'radiogroup' : 'group'}>
      {order.map((original, position) => {
        const answer = question.answers[original];
        const isSelected = selected.includes(original);
        let status = '';
        if (reveal) {
          if (answer.correct) status = isSelected ? 'is-correct' : 'is-missed';
          else if (isSelected) status = 'is-wrong';
          else status = 'is-neutral';
        }
        return (
          <button
            key={original}
            type="button"
            role={mode}
            aria-checked={isSelected}
            className={`answer ${isSelected ? 'is-selected' : ''} ${status}`}
            disabled={disabled}
            onClick={() => onToggle?.(original)}
          >
            <span className={`mark mark-${mode}`} aria-hidden="true" />
            <span className="answer-text">{answer.text}</span>
            {reveal && status === 'is-missed' && <span className="answer-tag">pominięta</span>}
            {reveal && status === 'is-wrong' && <span className="answer-tag">błędna</span>}
            {!reveal && position < 9 && (
              <kbd className="key-hint" aria-hidden="true">
                {position + 1}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
}
