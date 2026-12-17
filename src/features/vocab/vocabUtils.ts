import { ExtractedExampleVocab } from '../../data';
import { PartOfSpeech, SavedVocabItem } from '../../types/grammar';
import { VocabSaveInput } from '../../types/contracts';

export type VocabSubTab = 'my-vocab' | 'weak-vocab' | 'explore-n3';

export type VocabQuizSource = 'my-vocab' | 'weak-vocab' | 'n3-random';

export type VocabQuizMode = 'mcq' | 'flashcard';

export type PosFilterKey =
  | 'all'
  | '명사'
  | '동사'
  | 'い형용사'
  | 'な형용사'
  | '부사'
  | '기타';

export type MyVocabSortKey = 'latest' | 'most-wrong' | 'alphabetical';

export const ALL_POS_OPTIONS: PartOfSpeech[] = [
  '명사',
  '5단동사(1류)',
  '1단동사(2류)',
  '불규칙동사(3류)',
  'い형용사',
  'な형용사',
  '부사',
  '연체사',
  '접속사',
  '감동사',
  '표현'
];

export const POS_FILTER_CHIPS: { key: PosFilterKey; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: '명사', label: '명사' },
  { key: '동사', label: '동사' },
  { key: 'い형용사', label: 'い형용사' },
  { key: 'な형용사', label: 'な형용사' },
  { key: '부사', label: '부사' },
  { key: '기타', label: '기타·표현' }
];

export function matchesPosFilter(pos: PartOfSpeech, filter: PosFilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === '동사') {
    return (
      pos === '5단동사(1류)' ||
      pos === '1단동사(2류)' ||
      pos === '불규칙동사(3류)'
    );
  }
  if (filter === '기타') {
    return (
      pos === '연체사' ||
      pos === '접속사' ||
      pos === '감동사' ||
      pos === '표현'
    );
  }
  return pos === filter;
}

export function getPosBadgeClass(pos: PartOfSpeech): string {
  switch (pos) {
    case '명사':
      return 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60';
    case '5단동사(1류)':
    case '1단동사(2류)':
    case '불규칙동사(3류)':
      return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60';
    case 'い형용사':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60';
    case 'な형용사':
      return 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60';
    case '부사':
      return 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60';
    default:
      return 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border-purple-200/70 dark:border-purple-800/60';
  }
}

export function getShortPosLabel(pos: PartOfSpeech): string {
  switch (pos) {
    case '5단동사(1류)':
      return '5단동사';
    case '1단동사(2류)':
      return '1단동사';
    case '불규칙동사(3류)':
      return '불규칙동사';
    default:
      return pos;
  }
}

export interface QuizVocabTarget {
  id: string;
  baseForm: string;
  reading: string;
  pos: PartOfSpeech;
  meaning: string;
  kanjiNote?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  sourceGrammarId?: string;
  isCustom?: boolean;
}

export function savedItemToQuizTarget(item: SavedVocabItem): QuizVocabTarget {
  return {
    id: item.id,
    baseForm: item.baseForm,
    reading: item.reading,
    pos: item.pos,
    meaning: item.meaning,
    kanjiNote: item.kanjiNote,
    exampleSentence: item.exampleSentence,
    exampleTranslation: item.exampleTranslation,
    sourceGrammarId: item.sourceGrammarId,
    isCustom: item.isCustom
  };
}

export function extractedItemToQuizTarget(item: ExtractedExampleVocab): QuizVocabTarget {
  return {
    id: item.id,
    baseForm: item.baseForm,
    reading: item.reading,
    pos: item.pos,
    meaning: item.meaning,
    kanjiNote: item.kanjiNote,
    exampleSentence: item.exampleSentence,
    exampleTranslation: item.exampleTranslation,
    sourceGrammarId: item.sourceGrammarId,
    isCustom: false
  };
}

export function quizTargetToSaveInput(target: QuizVocabTarget): VocabSaveInput {
  return {
    id: target.id,
    baseForm: target.baseForm,
    reading: target.reading,
    pos: target.pos,
    meaning: target.meaning,
    kanjiNote: target.kanjiNote,
    exampleSentence: target.exampleSentence,
    exampleTranslation: target.exampleTranslation,
    sourceGrammarId: target.sourceGrammarId,
    isCustom: target.isCustom
  };
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}
