import { parseQuestions } from './parser';
import type { QuestionBank } from './types';

/**
 * Wszystkie pliki z folderu /questions są wykrywane automatycznie przy buildzie
 * (i na bieżąco w trybie dev) – bez ręcznego manifestu.
 */
const files = import.meta.glob('/questions/*.txt', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

export function bankFromText(fileName: string, raw: string): QuestionBank {
  const id = fileName.replace(/\.txt$/i, '');
  const { name, questions, warnings } = parseQuestions(raw);
  return { id, fileName, name: name ?? id, questions, warnings };
}

export async function loadBanks(): Promise<QuestionBank[]> {
  const entries = await Promise.all(
    Object.entries(files).map(async ([path, load]) => {
      const fileName = path.split('/').pop() ?? path;
      return bankFromText(fileName, await load());
    }),
  );
  return entries.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}
