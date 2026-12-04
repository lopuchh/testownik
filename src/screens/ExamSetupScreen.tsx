import { useMemo, useState } from 'react';
import { NumberField, ScreenHeader, Toggle } from '../components/ui';
import { createExam, normalizeExamSettings, type ExamSettings, type ExamState } from '../lib/exam';
import { countLabel } from '../lib/format';
import { defaultRng } from '../lib/random';
import { loadSettings, saveSettings } from '../lib/storage';
import type { QuestionBank } from '../lib/types';

interface Props {
  bank: QuestionBank;
  onBack: () => void;
  onStart: (exam: ExamState) => void;
}

export function ExamSetupScreen({ bank, onBack, onStart }: Props) {
  const total = bank.questions.length;
  const initial = useMemo(() => loadSettings(bank), [bank]);
  const [exam, setExam] = useState<ExamSettings>(initial.exam);
  const update = (patch: Partial<ExamSettings>) => setExam((s) => normalizeExamSettings({ ...s, ...patch }, total));

  const start = () => {
    const settings = normalizeExamSettings(exam, total);
    saveSettings(bank.id, { ...loadSettings(bank), exam: settings });
    onStart(createExam(bank.questions, settings, defaultRng, Date.now()));
  };

  return (
    <div className="screen">
      <ScreenHeader title="Egzamin" subtitle={bank.name} onBack={onBack} backLabel="Baza" />
      <section className="card settings">
        <h2>Ustawienia egzaminu</h2>
        <NumberField
          label="Liczba pytań"
          hint={`Od 1 do ${total}. Pytania są losowane bez powtórzeń.`}
          value={exam.questionCount}
          min={1}
          max={total}
          onChange={(v) => update({ questionCount: v })}
        />
        <NumberField
          label="Limit czasu (minuty)"
          hint="0 = bez limitu. Po upływie czasu egzamin kończy się automatycznie."
          value={exam.timeLimitMinutes}
          min={0}
          max={600}
          onChange={(v) => update({ timeLimitMinutes: v })}
        />
        <Toggle
          label="Pokazuj pytania wielokrotnego wyboru"
          hint="Wyłączone: zawsze checkboxy, bez wskazówki."
          checked={exam.showMultiHint}
          onChange={(v) => update({ showMultiHint: v })}
        />
        <Toggle label="Tasuj kolejność odpowiedzi" checked={exam.shuffleAnswers} onChange={(v) => update({ shuffleAnswers: v })} />
      </section>
      <p className="muted small center">
        W trakcie egzaminu nie ma podpowiedzi. Możesz wracać do poprzednich pytań i zmieniać odpowiedzi.
      </p>
      <div className="actionbar">
        <button type="button" className="btn btn-primary btn-wide" onClick={start}>
          Rozpocznij · {countLabel(exam.questionCount, 'pytanie', 'pytania', 'pytań')}
          {exam.timeLimitMinutes > 0 ? ` · ${exam.timeLimitMinutes} min` : ''}
        </button>
      </div>
    </div>
  );
}
