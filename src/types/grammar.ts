export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2';

export type CategoryId =
  | 'time'
  | 'reason'
  | 'condition'
  | 'contrast'
  | 'guess'
  | 'will'
  | 'degree'
  | 'state'
  | 'target'
  | 'keigo';

export type MainTabId = 'home' | 'dictionary' | 'vocab' | 'quiz' | 'records';

export type PartOfSpeech =
  | '명사'
  | '5단동사(1류)'
  | '1단동사(2류)'
  | '불규칙동사(3류)'
  | 'い형용사'
  | 'な형용사'
  | '부사'
  | '연체사'
  | '접속사'
  | '감동사'
  | '표현';

export interface SimilarGrammar {
  expression: string;       // 유사 문법 (예: 〜せいで)
  difference: string;       // 핵심 차이점 설명
}

export interface GrammarVocab {
  surface: string;          // 예문 내 실제 등장 형태 (후리가나 태그 제거 기준, 예: "撮れた", "無事に", "天気")
  baseForm: string;         // 사전 기본형/원형 (예: "撮る", "無事", "天気")
  reading: string;          // 히라가나 읽기 (예: "とる", "ぶじ", "てんき")
  kanjiNote?: string;       // 한자 훈·음 설명 (예: "撮(찍을 촬)", "天(하늘 천)·気(기운 기)")
  pos: PartOfSpeech;        // 품사 종류
  meaning: string;          // 한국어 뜻
}

export interface ClozeQuestion {
  id: string;               // 예: "n3-reason-001-c1"
  sentenceWithBlank: string;// "[雨|あめ]が[止|や]んだ___、[試合|しあい]ができたよ。"
  fullSentence: string;     // TTS 및 해설용 완성 문장 (후리가나 마크업 포함)
  ttsText: string;          // TTS 전용 순수 일본어 텍스트 ("雨が止んだおかげで、試合ができたよ。")
  translation: string;      // 한국어 해석
  acceptedAnswers: string[];// ["おかげで", "お陰で"] (히라가나/한자 모두 허용)
  connectionHint: string;   // 1차 힌트 (예: "동사 た형 + ___")
  firstCharHint: string;    // 2차 힌트 (예: "お〇〇〇")
}

export interface McqQuestion {
  id: string;               // 예: "n3-reason-001-m1"
  sentenceWithBlank: string;// 빈칸 포함 예문 (후리가나 마크업 포함)
  translation: string;      // 한국어 해석
  choices: [string, string, string, string]; // 4지선다 보기
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;      // 정답 및 오답(유사 문법) 해설
}

export interface GrammarItem {
  id: string;               // 예: "n3-reason-001"
  level: JlptLevel;         // "N3"
  categoryId: CategoryId;   // "reason"
  expression: string;       // "〜おかげで"
  meaning: string;          // "~덕분에"
  connection: string;       // "동사·い형용사 보통형 / な형용사+な / 명사+の + おかげで"
  nuance: string;           // 긍정적인 결과의 원인을 나타낼 때 사용
  similarGrammars: SimilarGrammar[];
  clozeQuestions: ClozeQuestion[]; // 2~3문항
  mcqQuestions: McqQuestion[];     // 1~2문항
  vocab?: GrammarVocab[];          // 예문 속 핵심 단어 사전 데이터
}

export interface SrsProgress {
  questionId: string;
  grammarId: string;
  stage: number;            // 0(1h) ~ 9(180d 상한 영구 순환, 졸업 없음!)
  nextReviewAt: number;     // Unix Timestamp (ms)
  wrongCount: number;
  correctCount: number;
  lastReviewedAt: number;
}

export interface SavedVocabItem {
  id: string;                 // 고유 ID (예: "vocab-合格-ごうかく" 또는 "custom-1700000000")
  baseForm: string;           // 단어 표기/한자 (예: "合格")
  reading: string;            // 히라가나 읽기 (예: "ごうかく")
  pos: PartOfSpeech;          // 품사 종류
  meaning: string;            // 한국어 뜻
  kanjiNote?: string;         // 한자 구성 훈·음 및 메모
  exampleSentence?: string;   // 출처 예문 (후리가나 마크업 가능)
  exampleTranslation?: string;// 예문 한국어 해석
  sourceGrammarId?: string;   // 연결된 문법 ID (있는 경우)
  isCustom: boolean;          // 사용자 직접 추가 단어 여부
  inMyVocab: boolean;         // '내 단어장' 명시적 저장 여부
  manualWeakFlag: boolean;    // 사용자 수동 '헷갈리는 단어' 체크 여부
  correctCount: number;       // 단어 암기/퀴즈 정답 횟수
  wrongCount: number;         // 단어 암기/퀴즈 오답 횟수
  consecutiveCorrect: number; // 최근 연속 정답 횟수 (3회 연속 정답 시 취약 상태 극복)
  createdAt: number;
  lastReviewedAt?: number;
}

export interface DailyStudyRecord {
  date: string;               // "YYYY-MM-DD"
  clozeSolved: number;
  clozeCorrect: number;
  mcqSolved: number;
  mcqCorrect: number;
  vocabReviewed: number;
}

export interface UserSettings {
  showFurigana: boolean;
  ttsRate: 0.8 | 1.0 | 1.2;
  autoPlayTtsOnAnswer: boolean;
  darkMode: boolean;
  maxSrsIntervalDays: 90 | 180 | 365; // 졸업 없는 영구 복습의 최대 주기 한도 (기본 180일)
}

export interface ActiveWordPopupPayload {
  surface: string;
  baseForm: string;
  reading: string;
  pos: PartOfSpeech;
  meaning: string;
  kanjiNote?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  sourceGrammarId?: string;
}

export interface BackupDataPayload {
  version: number;
  exportedAt: string;
  srsMap: Record<string, SrsProgress>;
  bookmarks: string[];
  wrongGrammarIds: string[];
  vocabMap: Record<string, SavedVocabItem>;
  dailyRecords: Record<string, DailyStudyRecord>;
  quizBestScores: Record<string, { score: number; total: number; updatedAt: number }>;
  settings: UserSettings;
}
