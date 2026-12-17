import {
  BackupDataPayload,
  DailyStudyRecord,
  PartOfSpeech,
  SavedVocabItem,
  SrsProgress,
  UserSettings
} from '../types/grammar';

const DEFAULT_SETTINGS: UserSettings = {
  showFurigana: true,
  ttsRate: 1.0,
  autoPlayTtsOnAnswer: true,
  darkMode: false,
  maxSrsIntervalDays: 180
};

const VALID_POS: Set<PartOfSpeech> = new Set([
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
]);

function formatLocalDate(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 학습 기록 백업 데이터를 `munbeop-hanip-n3-backup-YYYY-MM-DD.json` 파일로 다운로드합니다.
 */
export async function exportBackupJson(payload: BackupDataPayload): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const dateStr = formatLocalDate(new Date());
  const filename = `munbeop-hanip-n3-backup-${dateStr}.json`;
  const jsonString = JSON.stringify(payload, null, 2);
  const claude = (window as any).claude;
  if (claude?.use) {
    const downloads = await claude.use('downloads');
    if (!downloads) throw new Error('이 화면에서는 파일을 저장할 수 없습니다. 크롬에서 열어 다시 시도해 주세요.');
    try {
      await downloads.save({ filename, data: jsonString });
    } catch (e: any) {
      throw new Error(e?.code === 'declined' ? '백업 저장을 취소했습니다.' : '파일을 저장하지 못했습니다. 크롬에서 열어 다시 시도해 주세요.');
    }
    return;
  }
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * 업로드된 JSON 문자열을 파싱하여 필수 백업 스키마를 검증하고 안전한 기본값으로 보정합니다.
 */
export function parseAndValidateBackupJson(jsonText: string): BackupDataPayload {
  if (!jsonText || typeof jsonText !== 'string') {
    throw new Error('백업 파일 내용이 비어 있습니다.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('유효한 JSON 형식의 파일이 아닙니다.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('백업 데이터 구조가 올바르지 않습니다.');
  }

  // Zustand persist 포맷(`{ state: { ... } }`)이 들어온 경우에도 유연하게 언래핑 지원
  const root = isPlainObject(parsed.state) && !('srsMap' in parsed) ? parsed.state : parsed;

  const recognizedKeys = [
    'version',
    'srsMap',
    'bookmarks',
    'wrongGrammarIds',
    'vocabMap',
    'dailyRecords',
    'quizBestScores',
    'settings'
  ];
  const hasAnyRecognizedKey = recognizedKeys.some((key) => key in root);
  if (!hasAnyRecognizedKey) {
    throw new Error('문법한입 N3 백업 파일 형식이 아닙니다. 필수 학습 데이터 필드를 찾을 수 없습니다.');
  }

  // 1. srsMap 검증 및 보정
  const srsMap: Record<string, SrsProgress> = {};
  if (isPlainObject(root.srsMap)) {
    for (const [key, val] of Object.entries(root.srsMap)) {
      if (!isPlainObject(val)) continue;
      const questionId = typeof val.questionId === 'string' && val.questionId ? val.questionId : key;
      const grammarId = typeof val.grammarId === 'string' ? val.grammarId : '';
      if (!questionId || !grammarId) continue;

      const rawStage = typeof val.stage === 'number' && Number.isFinite(val.stage) ? val.stage : 0;
      srsMap[questionId] = {
        questionId,
        grammarId,
        stage: Math.min(9, Math.max(0, Math.floor(rawStage))),
        nextReviewAt:
          typeof val.nextReviewAt === 'number' && Number.isFinite(val.nextReviewAt)
            ? val.nextReviewAt
            : Date.now(),
        wrongCount:
          typeof val.wrongCount === 'number' && val.wrongCount >= 0 ? Math.floor(val.wrongCount) : 0,
        correctCount:
          typeof val.correctCount === 'number' && val.correctCount >= 0
            ? Math.floor(val.correctCount)
            : 0,
        lastReviewedAt:
          typeof val.lastReviewedAt === 'number' && Number.isFinite(val.lastReviewedAt)
            ? val.lastReviewedAt
            : Date.now()
      };
    }
  }

  // 2. bookmarks & wrongGrammarIds
  const bookmarks = Array.isArray(root.bookmarks)
    ? Array.from(new Set(root.bookmarks.filter((x): x is string => typeof x === 'string' && x.length > 0)))
    : [];

  const wrongGrammarIds = Array.isArray(root.wrongGrammarIds)
    ? Array.from(
        new Set(root.wrongGrammarIds.filter((x): x is string => typeof x === 'string' && x.length > 0))
      )
    : [];

  // 3. vocabMap 검증 및 보정
  const vocabMap: Record<string, SavedVocabItem> = {};
  if (isPlainObject(root.vocabMap)) {
    for (const [key, val] of Object.entries(root.vocabMap)) {
      if (!isPlainObject(val)) continue;
      const baseForm = typeof val.baseForm === 'string' ? val.baseForm.trim() : '';
      if (!baseForm) continue;

      const id = typeof val.id === 'string' && val.id ? val.id : key;
      const reading = typeof val.reading === 'string' ? val.reading.trim() : baseForm;
      const pos: PartOfSpeech =
        typeof val.pos === 'string' && VALID_POS.has(val.pos as PartOfSpeech)
          ? (val.pos as PartOfSpeech)
          : '명사';
      const meaning = typeof val.meaning === 'string' ? val.meaning : '';

      vocabMap[id] = {
        id,
        baseForm,
        reading,
        pos,
        meaning,
        kanjiNote: typeof val.kanjiNote === 'string' ? val.kanjiNote : undefined,
        exampleSentence: typeof val.exampleSentence === 'string' ? val.exampleSentence : undefined,
        exampleTranslation:
          typeof val.exampleTranslation === 'string' ? val.exampleTranslation : undefined,
        sourceGrammarId: typeof val.sourceGrammarId === 'string' ? val.sourceGrammarId : undefined,
        isCustom: Boolean(val.isCustom),
        inMyVocab: val.inMyVocab !== undefined ? Boolean(val.inMyVocab) : true,
        manualWeakFlag: Boolean(val.manualWeakFlag),
        correctCount:
          typeof val.correctCount === 'number' && val.correctCount >= 0
            ? Math.floor(val.correctCount)
            : 0,
        wrongCount:
          typeof val.wrongCount === 'number' && val.wrongCount >= 0 ? Math.floor(val.wrongCount) : 0,
        consecutiveCorrect:
          typeof val.consecutiveCorrect === 'number' && val.consecutiveCorrect >= 0
            ? Math.floor(val.consecutiveCorrect)
            : 0,
        createdAt:
          typeof val.createdAt === 'number' && Number.isFinite(val.createdAt)
            ? val.createdAt
            : Date.now(),
        lastReviewedAt:
          typeof val.lastReviewedAt === 'number' && Number.isFinite(val.lastReviewedAt)
            ? val.lastReviewedAt
            : undefined
      };
    }
  }

  // 4. dailyRecords 검증 및 보정
  const dailyRecords: Record<string, DailyStudyRecord> = {};
  if (isPlainObject(root.dailyRecords)) {
    for (const [dateKey, val] of Object.entries(root.dailyRecords)) {
      if (!isPlainObject(val)) continue;
      const date = typeof val.date === 'string' && val.date ? val.date : dateKey;
      dailyRecords[date] = {
        date,
        clozeSolved:
          typeof val.clozeSolved === 'number' && val.clozeSolved >= 0 ? Math.floor(val.clozeSolved) : 0,
        clozeCorrect:
          typeof val.clozeCorrect === 'number' && val.clozeCorrect >= 0
            ? Math.floor(val.clozeCorrect)
            : 0,
        mcqSolved:
          typeof val.mcqSolved === 'number' && val.mcqSolved >= 0 ? Math.floor(val.mcqSolved) : 0,
        mcqCorrect:
          typeof val.mcqCorrect === 'number' && val.mcqCorrect >= 0 ? Math.floor(val.mcqCorrect) : 0,
        vocabReviewed:
          typeof val.vocabReviewed === 'number' && val.vocabReviewed >= 0
            ? Math.floor(val.vocabReviewed)
            : 0
      };
    }
  }

  // 5. quizBestScores 검증 및 보정
  const quizBestScores: Record<string, { score: number; total: number; updatedAt: number }> = {};
  if (isPlainObject(root.quizBestScores)) {
    for (const [quizKey, val] of Object.entries(root.quizBestScores)) {
      if (!isPlainObject(val)) continue;
      const score = typeof val.score === 'number' && val.score >= 0 ? Math.floor(val.score) : 0;
      const total = typeof val.total === 'number' && val.total > 0 ? Math.floor(val.total) : 1;
      const updatedAt =
        typeof val.updatedAt === 'number' && Number.isFinite(val.updatedAt)
          ? val.updatedAt
          : Date.now();
      quizBestScores[quizKey] = { score, total, updatedAt };
    }
  }

  // 6. settings 검증 및 보정
  const rawSettings = isPlainObject(root.settings) ? root.settings : {};
  const ttsRate: 0.8 | 1.0 | 1.2 =
    rawSettings.ttsRate === 0.8 || rawSettings.ttsRate === 1.0 || rawSettings.ttsRate === 1.2
      ? rawSettings.ttsRate
      : DEFAULT_SETTINGS.ttsRate;
  const maxSrsIntervalDays: 90 | 180 | 365 =
    rawSettings.maxSrsIntervalDays === 90 ||
    rawSettings.maxSrsIntervalDays === 180 ||
    rawSettings.maxSrsIntervalDays === 365
      ? rawSettings.maxSrsIntervalDays
      : DEFAULT_SETTINGS.maxSrsIntervalDays;

  const settings: UserSettings = {
    showFurigana:
      typeof rawSettings.showFurigana === 'boolean'
        ? rawSettings.showFurigana
        : DEFAULT_SETTINGS.showFurigana,
    ttsRate,
    autoPlayTtsOnAnswer:
      typeof rawSettings.autoPlayTtsOnAnswer === 'boolean'
        ? rawSettings.autoPlayTtsOnAnswer
        : DEFAULT_SETTINGS.autoPlayTtsOnAnswer,
    darkMode:
      typeof rawSettings.darkMode === 'boolean' ? rawSettings.darkMode : DEFAULT_SETTINGS.darkMode,
    maxSrsIntervalDays
  };

  return {
    version: typeof root.version === 'number' ? root.version : 1,
    exportedAt:
      typeof root.exportedAt === 'string' && root.exportedAt
        ? root.exportedAt
        : new Date().toISOString(),
    srsMap,
    bookmarks,
    wrongGrammarIds,
    vocabMap,
    dailyRecords,
    quizBestScores,
    settings
  };
}
