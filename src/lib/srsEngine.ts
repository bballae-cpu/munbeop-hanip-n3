import { QUIZ_UNLOCK_THRESHOLD } from '../constants/categories';
import {
  DAY_MS,
  DEFAULT_MAX_SRS_INTERVAL_DAYS,
  HOUR_MS,
  MAX_SRS_STAGE,
  SRS_STAGES,
  WEAK_VOCAB_ERROR_RATE_THRESHOLD,
  WEAK_VOCAB_MIN_ATTEMPTS_FOR_RATE,
  WEAK_VOCAB_MIN_WRONG_COUNT,
  WEAK_VOCAB_RECOVERY_STREAK
} from '../constants/srsIntervals';
import {
  ClozeQuestion,
  GrammarItem,
  SavedVocabItem,
  SrsProgress
} from '../types/grammar';

export interface DueReviewQuestionItem {
  grammar: GrammarItem;
  question: ClozeQuestion;
  srs: SrsProgress;
}

export interface CategoryProgressSummary {
  totalGrammars: number;
  learnedGrammars: number;
  ratio: number;
  percentage: number;
  isQuizUnlocked: boolean;
  remainingToUnlock: number;
}

/**
 * 졸업 없는 10단계(Stage 0~9) 영구 순환 망각곡선 복습 계산기
 * - 오답 시: Stage 0으로 즉시 강등, 1시간 뒤 재복습
 * - 정답 시: 첫 정답은 Stage 1(1일 뒤), 이후 MAX_SRS_STAGE(Stage 9)까지 상승하며
 *   최고 단계 도달 후에도 졸업하지 않고 `maxIntervalDays`(기본 180일) 상한 주기로 영구 반복됩니다.
 */
export function calculateNextSrsProgress(
  current: SrsProgress | undefined,
  questionId: string,
  grammarId: string,
  isCorrect: boolean,
  maxIntervalDays: number = DEFAULT_MAX_SRS_INTERVAL_DAYS,
  now: number = Date.now()
): SrsProgress {
  if (!isCorrect) {
    return {
      questionId,
      grammarId,
      stage: 0,
      nextReviewAt: now + HOUR_MS,
      wrongCount: (current?.wrongCount ?? 0) + 1,
      correctCount: current?.correctCount ?? 0,
      lastReviewedAt: now
    };
  }

  const nextStage =
    current === undefined ? 1 : Math.min(MAX_SRS_STAGE, Math.max(0, current.stage) + 1);
  const safeMaxDays = Math.max(1, maxIntervalDays);
  const stageIntervalMs = SRS_STAGES[nextStage]?.intervalMs ?? DEFAULT_MAX_SRS_INTERVAL_DAYS * DAY_MS;
  const intervalMs = Math.min(stageIntervalMs, safeMaxDays * DAY_MS);

  return {
    questionId,
    grammarId,
    stage: nextStage,
    nextReviewAt: now + intervalMs,
    wrongCount: current?.wrongCount ?? 0,
    correctCount: (current?.correctCount ?? 0) + 1,
    lastReviewedAt: now
  };
}

/**
 * 현재 시점(`now`) 기준으로 복습 주기가 도래한 빈칸 문항 목록을 반환합니다.
 * 단기 재확인(낮은 Stage) 및 오래 대기한 문항이 먼저 오도록 정렬합니다.
 */
export function getDueReviewQuestions(
  grammars: GrammarItem[],
  srsMap: Record<string, SrsProgress>,
  now: number = Date.now()
): DueReviewQuestionItem[] {
  const dueList: DueReviewQuestionItem[] = [];

  for (const grammar of grammars) {
    for (const question of grammar.clozeQuestions) {
      const srs = srsMap[question.id];
      if (srs && srs.nextReviewAt <= now) {
        dueList.push({ grammar, question, srs });
      }
    }
  }

  dueList.sort((a, b) => {
    if (a.srs.stage !== b.srs.stage) {
      return a.srs.stage - b.srs.stage;
    }
    return a.srs.nextReviewAt - b.srs.nextReviewAt;
  });

  return dueList;
}

/**
 * 카테고리(또는 전체 문법 배열)의 학습 진도율과 80% 실전 4지선다 퀴즈 해금 상태를 계산합니다.
 * - 문법의 빈칸 문항 중 1개 이상 `correctCount >= 1` 또는 `stage >= 1`이면 학습된 문법으로 인정합니다.
 */
export function getCategoryProgress(
  grammars: GrammarItem[],
  srsMap: Record<string, SrsProgress>
): CategoryProgressSummary {
  const totalGrammars = grammars.length;
  if (totalGrammars === 0) {
    return {
      totalGrammars: 0,
      learnedGrammars: 0,
      ratio: 0,
      percentage: 0,
      isQuizUnlocked: false,
      remainingToUnlock: 0
    };
  }

  let learnedGrammars = 0;
  for (const grammar of grammars) {
    const isLearned = grammar.clozeQuestions.some((q) => {
      const srs = srsMap[q.id];
      return Boolean(srs && (srs.correctCount >= 1 || srs.stage >= 1));
    });
    if (isLearned) {
      learnedGrammars += 1;
    }
  }

  const ratio = learnedGrammars / totalGrammars;
  const percentage = Math.round(ratio * 100);
  const requiredCount = Math.ceil(totalGrammars * QUIZ_UNLOCK_THRESHOLD);
  const remainingToUnlock = Math.max(0, requiredCount - learnedGrammars);
  const isQuizUnlocked = ratio >= QUIZ_UNLOCK_THRESHOLD;

  return {
    totalGrammars,
    learnedGrammars,
    ratio,
    percentage,
    isQuizUnlocked,
    remainingToUnlock
  };
}

/**
 * 자주 틀리는 단어장(취약 단어) 해당 여부를 판정합니다.
 * - 사용자가 수동으로 헷갈리는 단어(`manualWeakFlag`)에 체크했거나,
 * - 최근 연속 정답(`consecutiveCorrect`)이 3회 미만인 상태에서
 *   누적 오답 2회 이상 또는 3회 이상 풀이 중 오답률 40% 이상인 경우 `true`
 */
export function isWeakVocab(item: SavedVocabItem): boolean {
  if (item.manualWeakFlag === true) {
    return true;
  }

  if (item.consecutiveCorrect >= WEAK_VOCAB_RECOVERY_STREAK) {
    return false;
  }

  const totalAttempts = item.correctCount + item.wrongCount;
  if (item.wrongCount >= WEAK_VOCAB_MIN_WRONG_COUNT) {
    return true;
  }

  if (
    totalAttempts >= WEAK_VOCAB_MIN_ATTEMPTS_FOR_RATE &&
    item.wrongCount / totalAttempts >= WEAK_VOCAB_ERROR_RATE_THRESHOLD
  ) {
    return true;
  }

  return false;
}

/**
 * 단어의 누적 오답률을 0~100 사이의 정수 퍼센트로 반환합니다.
 */
export function getVocabErrorRate(item: SavedVocabItem): number {
  const totalAttempts = item.correctCount + item.wrongCount;
  if (totalAttempts <= 0) {
    return 0;
  }
  return Math.round((item.wrongCount / totalAttempts) * 100);
}

/**
 * 다음 복습 예정 타임스탬프를 한국어 상대 시간 문자열("지금 복습", "45분 뒤", "3일 뒤", "6개월 뒤" 등)로 포맷합니다.
 */
export function formatRelativeReviewTime(timestamp: number, now: number = Date.now()): string {
  const diffMs = timestamp - now;
  if (diffMs <= 0) {
    return '지금 복습';
  }

  const minuteMs = 60 * 1000;
  const diffMinutes = Math.max(1, Math.round(diffMs / minuteMs));
  if (diffMinutes < 60) {
    return `${diffMinutes}분 뒤`;
  }

  const diffHours = Math.round(diffMs / HOUR_MS);
  if (diffHours < 24) {
    return `${diffHours}시간 뒤`;
  }

  const diffDays = Math.round(diffMs / DAY_MS);
  if (diffDays < 30) {
    return `${diffDays}일 뒤`;
  }

  if (diffDays < 365) {
    const months = Math.max(1, Math.round(diffDays / 30));
    return `${months}개월 뒤`;
  }

  const years = Math.max(1, Math.round(diffDays / 365));
  return `${years}년 뒤`;
}
