export interface Answer {
  text: string;
  correct: boolean;
}

export interface Question {
  /** Stabilny identyfikator: hash treści pytania i odpowiedzi (z oznaczeniem poprawności). */
  id: string;
  /** Numer pytania w bazie (1..n, w kolejności z pliku, licząc tylko poprawne pytania). */
  number: number;
  /** Numer linii w pliku, w której zaczyna się pytanie. */
  line: number;
  text: string;
  answers: Answer[];
  /** true, gdy pytanie ma więcej niż jedną poprawną odpowiedź. */
  multi: boolean;
}

export interface ParseWarning {
  line: number;
  message: string;
}

export interface ParseResult {
  name: string | null;
  questions: Question[];
  warnings: ParseWarning[];
}

export interface QuestionBank {
  /** Nazwa pliku bez rozszerzenia; klucz w localStorage. */
  id: string;
  fileName: string;
  name: string;
  questions: Question[];
  warnings: ParseWarning[];
}

/** Generator liczb losowych z przedziału [0, 1) – wstrzykiwany, żeby dało się testować. */
export type Rng = () => number;
