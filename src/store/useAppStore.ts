import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import { del, get, set } from 'idb-keyval';
import { AppStoreState, VocabSaveInput } from '../types/contracts';
import {
  BackupDataPayload,
  DailyStudyRecord,
  SavedVocabItem,
  UserSettings
} from '../types/grammar';
import { calculateNextSrsProgress } from '../lib/srsEngine';
import { DEFAULT_MAX_SRS_INTERVAL_DAYS, WEAK_VOCAB_RECOVERY_STREAK } from '../constants/srsIntervals';

const STORE_KEY = 'munbeop-hanip-n3-store';

/** IndexedDB 우선, 실패 시 localStorage 폴백 */
const hybridStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const v = await get<string>(name);
      if (v !== undefined && v !== null) return v;
    } catch {
      /* fall through */
    }
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await set(name, value);
      return;
    } catch {
      /* fall through */
    }
    try {
      localStorage.setItem(name, value);
    } catch {
      /* ignore */
    }
  },
  removeItem: async (name) => {
    try {
      await del(name);
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  }
};

export const DEFAULT_SETTINGS: UserSettings = {
  showFurigana: true,
  ttsRate: 1.0,
  autoPlayTtsOnAnswer: true,
  darkMode: false,
  maxSrsIntervalDays: DEFAULT_MAX_SRS_INTERVAL_DAYS
};

function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function emptyDaily(date: string): DailyStudyRecord {
  return { date, clozeSolved: 0, clozeCorrect: 0, mcqSolved: 0, mcqCorrect: 0, vocabReviewed: 0 };
}

function applyDarkClass(dark: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark);
  }
}

function vocabIdOf(baseForm: string, reading: string): string {
  return `vocab-${baseForm.trim()}-${reading.trim()}`;
}

function buildVocabItem(input: VocabSaveInput, existing?: SavedVocabItem): SavedVocabItem {
  const id = input.id ?? existing?.id ?? vocabIdOf(input.baseForm, input.reading);
  return {
    id,
    baseForm: input.baseForm,
    reading: input.reading,
    pos: input.pos,
    meaning: input.meaning,
    kanjiNote: input.kanjiNote ?? existing?.kanjiNote,
    exampleSentence: input.exampleSentence ?? existing?.exampleSentence,
    exampleTranslation: input.exampleTranslation ?? existing?.exampleTranslation,
    sourceGrammarId: input.sourceGrammarId ?? existing?.sourceGrammarId,
    isCustom: input.isCustom ?? existing?.isCustom ?? false,
    inMyVocab: existing?.inMyVocab ?? false,
    manualWeakFlag: input.manualWeakFlag ?? existing?.manualWeakFlag ?? false,
    correctCount: existing?.correctCount ?? 0,
    wrongCount: existing?.wrongCount ?? 0,
    consecutiveCorrect: existing?.consecutiveCorrect ?? 0,
    createdAt: existing?.createdAt ?? Date.now(),
    lastReviewedAt: existing?.lastReviewedAt
  };
}

type PersistedSlice = Pick<
  AppStoreState,
  'srsMap' | 'bookmarks' | 'wrongGrammarIds' | 'vocabMap' | 'dailyRecords' | 'quizBestScores' | 'settings'
>;

const initialPersisted: PersistedSlice = {
  srsMap: {},
  bookmarks: [],
  wrongGrammarIds: [],
  vocabMap: {},
  dailyRecords: {},
  quizBestScores: {},
  settings: DEFAULT_SETTINGS
};

export const useAppStore = create<AppStoreState>()(
  persist(
    (setState, getState) => {
      const bumpDaily = (patch: Partial<Omit<DailyStudyRecord, 'date'>>) => {
        const key = todayKey();
        const records = getState().dailyRecords;
        const cur = records[key] ?? emptyDaily(key);
        const next: DailyStudyRecord = { ...cur };
        (Object.keys(patch) as (keyof typeof patch)[]).forEach((k) => {
          next[k] = (cur[k] as number) + (patch[k] ?? 0);
        });
        setState({ dailyRecords: { ...records, [key]: next } });
      };

      return {
        // Navigation & overlays
        activeTab: 'home',
        setActiveTab: (tab) => setState({ activeTab: tab }),
        activeClozeSession: null,
        startClozeSession: (config) =>
          setState({ activeClozeSession: config, selectedGrammarId: null, activeWordPopup: null }),
        exitClozeSession: () => setState({ activeClozeSession: null }),
        selectedGrammarId: null,
        openGrammarModal: (grammarId) => setState({ selectedGrammarId: grammarId }),
        closeGrammarModal: () => setState({ selectedGrammarId: null }),
        activeWordPopup: null,
        openWordPopup: (payload) => setState({ activeWordPopup: payload }),
        closeWordPopup: () => setState({ activeWordPopup: null }),

        ...initialPersisted,

        // Grammar & SRS
        recordClozeAttempt: (questionId, grammarId, isCorrect) => {
          const { srsMap, settings, wrongGrammarIds } = getState();
          const next = calculateNextSrsProgress(
            srsMap[questionId],
            questionId,
            grammarId,
            isCorrect,
            settings.maxSrsIntervalDays
          );
          setState({
            srsMap: { ...srsMap, [questionId]: next },
            wrongGrammarIds:
              !isCorrect && !wrongGrammarIds.includes(grammarId)
                ? [...wrongGrammarIds, grammarId]
                : wrongGrammarIds
          });
          bumpDaily({ clozeSolved: 1, clozeCorrect: isCorrect ? 1 : 0 });
          return next;
        },
        recordMcqResult: (quizKey, score, total, wrongIds) => {
          const { quizBestScores, wrongGrammarIds } = getState();
          const prev = quizBestScores[quizKey];
          const better = !prev || score / Math.max(1, total) >= prev.score / Math.max(1, prev.total);
          const mergedWrong = Array.from(new Set([...wrongGrammarIds, ...wrongIds]));
          setState({
            quizBestScores: better
              ? { ...quizBestScores, [quizKey]: { score, total, updatedAt: Date.now() } }
              : quizBestScores,
            wrongGrammarIds: mergedWrong
          });
          bumpDaily({ mcqSolved: total, mcqCorrect: score });
        },
        toggleBookmark: (grammarId) => {
          const { bookmarks } = getState();
          setState({
            bookmarks: bookmarks.includes(grammarId)
              ? bookmarks.filter((id) => id !== grammarId)
              : [...bookmarks, grammarId]
          });
        },
        clearWrongGrammar: (grammarId) =>
          setState({ wrongGrammarIds: getState().wrongGrammarIds.filter((id) => id !== grammarId) }),

        // Vocabulary
        saveWordToMyVocab: (word) => {
          const { vocabMap } = getState();
          const id = word.id ?? vocabIdOf(word.baseForm, word.reading);
          const item = { ...buildVocabItem({ ...word, id }, vocabMap[id]), inMyVocab: true };
          setState({ vocabMap: { ...vocabMap, [id]: item } });
          return item;
        },
        addCustomVocab: (input) => {
          const { vocabMap } = getState();
          const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const item: SavedVocabItem = {
            ...buildVocabItem({ ...input, id, isCustom: true }),
            inMyVocab: true
          };
          setState({ vocabMap: { ...vocabMap, [id]: item } });
          return item;
        },
        updateVocabItem: (id, patch) => {
          const { vocabMap } = getState();
          const cur = vocabMap[id];
          if (!cur) return;
          setState({ vocabMap: { ...vocabMap, [id]: { ...cur, ...patch } } });
        },
        removeVocabFromMyList: (id) => {
          const { vocabMap } = getState();
          const cur = vocabMap[id];
          if (!cur) return;
          setState({ vocabMap: { ...vocabMap, [id]: { ...cur, inMyVocab: false } } });
        },
        deleteVocabCompletely: (id) => {
          const { [id]: _removed, ...rest } = getState().vocabMap;
          setState({ vocabMap: rest });
        },
        toggleVocabWeakFlag: (id, fallbackWord) => {
          const { vocabMap } = getState();
          const cur = vocabMap[id] ?? (fallbackWord ? buildVocabItem({ ...fallbackWord, id }) : undefined);
          if (!cur) return;
          setState({ vocabMap: { ...vocabMap, [id]: { ...cur, manualWeakFlag: !cur.manualWeakFlag } } });
        },
        recordVocabQuizAttempt: (id, isCorrect, fallbackWord) => {
          const { vocabMap } = getState();
          const cur = vocabMap[id] ?? (fallbackWord ? buildVocabItem({ ...fallbackWord, id }) : undefined);
          if (!cur) return;
          const consecutiveCorrect = isCorrect ? cur.consecutiveCorrect + 1 : 0;
          const recovered = isCorrect && consecutiveCorrect >= WEAK_VOCAB_RECOVERY_STREAK;
          const next: SavedVocabItem = {
            ...cur,
            correctCount: cur.correctCount + (isCorrect ? 1 : 0),
            wrongCount: cur.wrongCount + (isCorrect ? 0 : 1),
            consecutiveCorrect,
            // 3연속 정답 시 수동 취약 표시도 함께 해제 (극복)
            manualWeakFlag: recovered ? false : cur.manualWeakFlag,
            lastReviewedAt: Date.now()
          };
          setState({ vocabMap: { ...vocabMap, [id]: next } });
          bumpDaily({ vocabReviewed: 1 });
        },

        // Settings & backup
        updateSettings: (patch) => {
          const settings = { ...getState().settings, ...patch };
          setState({ settings });
          applyDarkClass(settings.darkMode);
        },
        toggleFurigana: () =>
          setState({ settings: { ...getState().settings, showFurigana: !getState().settings.showFurigana } }),
        toggleDarkMode: () => {
          const settings = { ...getState().settings, darkMode: !getState().settings.darkMode };
          setState({ settings });
          applyDarkClass(settings.darkMode);
        },
        importBackupData: (data: BackupDataPayload) => {
          const settings = { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) };
          setState({
            srsMap: data.srsMap ?? {},
            bookmarks: data.bookmarks ?? [],
            wrongGrammarIds: data.wrongGrammarIds ?? [],
            vocabMap: data.vocabMap ?? {},
            dailyRecords: data.dailyRecords ?? {},
            quizBestScores: data.quizBestScores ?? {},
            settings
          });
          applyDarkClass(settings.darkMode);
        },
        resetAllProgress: () => {
          const settings = getState().settings;
          setState({ ...initialPersisted, settings });
        }
      };
    },
    {
      name: STORE_KEY,
      version: 1,
      storage: createJSONStorage(() => hybridStorage),
      partialize: (s) => ({
        srsMap: s.srsMap,
        bookmarks: s.bookmarks,
        wrongGrammarIds: s.wrongGrammarIds,
        vocabMap: s.vocabMap,
        dailyRecords: s.dailyRecords,
        quizBestScores: s.quizBestScores,
        settings: s.settings,
        activeTab: s.activeTab
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppStoreState>;
        return {
          ...current,
          ...p,
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) }
        };
      },
      onRehydrateStorage: () => (state) => {
        applyDarkClass(state?.settings.darkMode ?? false);
      }
    }
  )
);

export default useAppStore;
