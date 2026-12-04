import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ThemeToggle } from './components/ThemeToggle';
import { loadBanks } from './lib/banks';
import { finishExam, gradeExam, type ExamState } from './lib/exam';
import { addMistakes } from './lib/stats';
import { loadStats, saveStats, type LearnKind } from './lib/storage';
import type { QuestionBank } from './lib/types';
import { BankScreen } from './screens/BankScreen';
import { BrowseScreen } from './screens/BrowseScreen';
import { ExamResultScreen } from './screens/ExamResultScreen';
import { ExamScreen } from './screens/ExamScreen';
import { ExamSetupScreen } from './screens/ExamSetupScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LearnScreen } from './screens/LearnScreen';
import { LearnSetupScreen } from './screens/LearnSetupScreen';

type Screen =
  | { name: 'home' }
  | { name: 'bank'; bankId: string }
  | { name: 'learnSetup'; bankId: string; kind: LearnKind }
  | { name: 'learn'; bankId: string }
  | { name: 'examSetup'; bankId: string }
  | { name: 'exam'; bankId: string; exam: ExamState }
  | { name: 'examResult'; bankId: string; exam: ExamState }
  | { name: 'browse'; bankId: string };

const HOME: Screen = { name: 'home' };
const depth = (s: Screen) => (s.name === 'home' ? 0 : s.name === 'bank' ? 1 : 2);
const parentOf = (s: Screen): Screen => (s.name === 'home' || s.name === 'bank' ? HOME : { name: 'bank', bankId: s.bankId });

export default function App() {
  const [banks, setBanks] = useState<QuestionBank[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>(HOME);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  /** Ekran docelowy przy cofaniu o kilka poziomów przez history.go(). */
  const pendingRef = useRef<Screen | null>(null);

  useEffect(() => {
    loadBanks()
      .then(setBanks)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Przycisk „wstecz” w przeglądarce/telefonie przechodzi poziom wyżej zamiast zamykać aplikację.
  useEffect(() => {
    const onPop = () => {
      const current = screenRef.current;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) {
        setScreen(pending);
        return;
      }
      if (current.name === 'exam' && !window.confirm('Przerwać egzamin? Odpowiedzi nie zostaną zapisane.')) {
        window.history.pushState({ testownik: true }, '');
        return;
      }
      setScreen(parentOf(current));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen.name]);

  /** Nawigacja z utrzymaniem historii: głębiej – push, ten sam poziom – zamiana, płycej – history.go(). */
  const navigate = useCallback((target: Screen) => {
    const diff = depth(target) - depth(screenRef.current);
    if (diff > 0) {
      for (let i = 0; i < diff; i++) window.history.pushState({ testownik: true }, '');
      setScreen(target);
    } else if (diff < 0) {
      pendingRef.current = target;
      window.history.go(diff);
    } else {
      setScreen(target);
    }
  }, []);

  const bank = screen.name !== 'home' ? banks?.find((b) => b.id === screen.bankId) : undefined;
  const toBank = (bankId: string) => navigate({ name: 'bank', bankId });

  const finishExamAndShow = (bankId: string, exam: ExamState) => {
    const target = banks?.find((b) => b.id === bankId);
    const finished = finishExam(exam, Date.now());
    if (target) {
      const result = gradeExam(finished, new Map(target.questions.map((q) => [q.id, q])));
      const wrongIds = result.items.filter((i) => i.answered && !i.correct).map((i) => i.id);
      saveStats(bankId, addMistakes(loadStats(bankId), wrongIds));
    }
    navigate({ name: 'examResult', bankId, exam: finished });
  };

  let content: ReactNode;
  if (error) {
    content = (
      <div className="card">
        <p>Nie udało się wczytać baz pytań: {error}</p>
      </div>
    );
  } else if (!banks) {
    content = <p className="muted center">Wczytywanie baz…</p>;
  } else if (screen.name === 'home') {
    content = <HomeScreen banks={banks} onOpen={toBank} />;
  } else if (!bank) {
    content = (
      <div className="card">
        <p>Nie znaleziono bazy „{screen.bankId}”.</p>
        <button type="button" className="btn" onClick={() => navigate(HOME)}>
          Wróć do listy baz
        </button>
      </div>
    );
  } else {
    const bankId = bank.id;
    switch (screen.name) {
      case 'bank':
        content = (
          <BankScreen
            key={bankId}
            bank={bank}
            onBack={() => navigate(HOME)}
            onContinue={() => navigate({ name: 'learn', bankId })}
            onLearnSetup={(kind) => navigate({ name: 'learnSetup', bankId, kind })}
            onExam={() => navigate({ name: 'examSetup', bankId })}
            onBrowse={() => navigate({ name: 'browse', bankId })}
          />
        );
        break;
      case 'learnSetup':
        content = (
          <LearnSetupScreen
            key={`${bankId}-${screen.kind}`}
            bank={bank}
            kind={screen.kind}
            onBack={() => toBank(bankId)}
            onStarted={() => navigate({ name: 'learn', bankId })}
          />
        );
        break;
      case 'learn':
        content = (
          <LearnScreen
            key={bankId}
            bank={bank}
            onExit={() => toBank(bankId)}
            onRestart={(kind) => navigate({ name: 'learnSetup', bankId, kind })}
          />
        );
        break;
      case 'examSetup':
        content = (
          <ExamSetupScreen bank={bank} onBack={() => toBank(bankId)} onStart={(exam) => navigate({ name: 'exam', bankId, exam })} />
        );
        break;
      case 'exam':
        content = (
          <ExamScreen
            bank={bank}
            exam={screen.exam}
            onChange={(exam) => setScreen({ name: 'exam', bankId, exam })}
            onFinish={(exam) => finishExamAndShow(bankId, exam)}
            onAbort={() => toBank(bankId)}
          />
        );
        break;
      case 'examResult':
        content = (
          <ExamResultScreen
            bank={bank}
            exam={screen.exam}
            onBack={() => toBank(bankId)}
            onNew={() => navigate({ name: 'examSetup', bankId })}
          />
        );
        break;
      case 'browse':
        content = <BrowseScreen bank={bank} onBack={() => toBank(bankId)} />;
        break;
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <button type="button" className="logo" onClick={() => navigate(HOME)}>
          Testownik
        </button>
        <ThemeToggle />
      </header>
      <main>{content}</main>
    </div>
  );
}
