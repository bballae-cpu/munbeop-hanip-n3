import {
  ActiveWordPopupPayload,
  BackupDataPayload,
  CategoryId,
  DailyStudyRecord,
  GrammarItem,
  MainTabId,
  PartOfSpeech,
  SavedVocabItem,
  SrsProgress,
  UserSettings
} from './grammar';

export interface ClozeSessionConfig {
  mode: 'category' | 'srs-review' | 'wrong-note' | 'single-grammar';
  categoryId?: CategoryId;
  grammarId?: string;
}

export interface VocabSaveInput {
  id?: string;
  baseForm: string;
  reading: string;
  pos: PartOfSpeech;
  meaning: string;
  kanjiNote?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  sourceGrammarId?: string;
  isCustom?: boolean;
  manualWeakFlag?: boolean;
}

export interface AppStoreState {
  // Navigation & Overlays
  activeTab: MainTabId;
  setActiveTab: (tab: MainTabId) => void;
  activeClozeSession: ClozeSessionConfig | null;
  startClozeSession: (config: ClozeSessionConfig) => void;
  exitClozeSession: () => void;
  selectedGrammarId: string | null;
  openGrammarModal: (grammarId: string) => void;
  closeGrammarModal: () => void;
  activeWordPopup: ActiveWordPopupPayload | null;
  openWordPopup: (payload: ActiveWordPopupPayload) => void;
  closeWordPopup: () => void;

  // Persisted State
  srsMap: Record<string, SrsProgress>;
  bookmarks: string[];
  wrongGrammarIds: string[];
  vocabMap: Record<string, SavedVocabItem>;
  dailyRecords: Record<string, DailyStudyRecord>;
  quizBestScores: Record<string, { score: number; total: number; updatedAt: number }>;
  settings: UserSettings;

  // Grammar & SRS Actions
  recordClozeAttempt: (questionId: string, grammarId: string, isCorrect: boolean) => SrsProgress;
  recordMcqResult: (quizKey: string, score: number, total: number, wrongGrammarIdsInQuiz: string[]) => void;
  toggleBookmark: (grammarId: string) => void;
  clearWrongGrammar: (grammarId: string) => void;

  // Vocabulary Actions
  saveWordToMyVocab: (word: VocabSaveInput) => SavedVocabItem;
  addCustomVocab: (input: {
    baseForm: string;
    reading: string;
    pos: PartOfSpeech;
    meaning: string;
    kanjiNote?: string;
    exampleSentence?: string;
    exampleTranslation?: string;
  }) => SavedVocabItem;
  updateVocabItem: (
    id: string,
    patch: Partial<
      Pick<
        SavedVocabItem,
        | 'baseForm'
        | 'reading'
        | 'pos'
        | 'meaning'
        | 'kanjiNote'
        | 'exampleSentence'
        | 'exampleTranslation'
        | 'inMyVocab'
        | 'manualWeakFlag'
      >
    >
  ) => void;
  removeVocabFromMyList: (id: string) => void;
  deleteVocabCompletely: (id: string) => void;
  toggleVocabWeakFlag: (id: string, fallbackWord?: VocabSaveInput) => void;
  recordVocabQuizAttempt: (id: string, isCorrect: boolean, fallbackWord?: VocabSaveInput) => void;

  // Settings & Backup Actions
  updateSettings: (patch: Partial<UserSettings>) => void;
  toggleFurigana: () => void;
  toggleDarkMode: () => void;
  importBackupData: (data: BackupDataPayload) => void;
  resetAllProgress: () => void;
}

/**
 * Shared component prop contracts (implemented by ui-shell worker):
 *
 * - FuriganaTextProps (`src/components/FuriganaText.tsx`):
 *   {
 *     text: string;
 *     className?: string;
 *     forceFurigana?: boolean;
 *     enableWordClick?: boolean;
 *     contextGrammar?: GrammarItem;
 *     exampleSentence?: string;
 *     exampleTranslation?: string;
 *   }
 *
 * - TtsButtonProps (`src/components/TtsButton.tsx`):
 *   {
 *     text: string;
 *     size?: 'sm' | 'md' | 'lg';
 *     label?: string;
 *     className?: string;
 *   }
 *
 * - LayoutProps (`src/components/Layout.tsx`):
 *   {
 *     children: React.ReactNode;
 *   }
 *
 * - GrammarDetailModal (`src/components/GrammarDetailModal.tsx`):
 *   Reads `selectedGrammarId` and `closeGrammarModal` directly from `useAppStore()`.
 *
 * - WordDetailSheet (`src/components/WordDetailSheet.tsx`):
 *   Reads `activeWordPopup` and `closeWordPopup` directly from `useAppStore()`.
 */
export interface FuriganaTextProps {
  text: string;
  className?: string;
  forceFurigana?: boolean;
  enableWordClick?: boolean;
  contextGrammar?: GrammarItem;
  exampleSentence?: string;
  exampleTranslation?: string;
}

export interface TtsButtonProps {
  text: string;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}
