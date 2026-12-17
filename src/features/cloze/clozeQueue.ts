import { CATEGORY_MAP } from '../../constants/categories';
import { ALL_GRAMMARS, getGrammarById, getGrammarsByCategory } from '../../data';
import { getDueReviewQuestions } from '../../lib/srsEngine';
import { ClozeSessionConfig } from '../../types/contracts';
import { ClozeQuestion, GrammarItem, SrsProgress } from '../../types/grammar';

export const CATEGORY_SESSION_TARGET = 12; // 10~15문항 세션 목표 크기
export const CATEGORY_SESSION_MIN = 10;

export interface ClozeQueueItem {
  key: string;
  grammar: GrammarItem;
  question: ClozeQuestion;
  isRetry: boolean;
  retryRound: number;
}

export interface ClozeSessionRecord {
  questionId: string;
  grammarId: string;
  expression: string;
  meaning: string;
  firstTryCorrect: boolean;
  retryAttempts: number;
  finalSrs: SrsProgress;
}

export interface ClozeSessionPlan {
  mode: ClozeSessionConfig['mode'];
  title: string;
  subtitle: string;
  badgeText: string;
  badgeClass: string;
  items: ClozeQueueItem[];
  emptyTitle: string;
  emptyDescription: string;
}

interface GrammarQuestionPair {
  grammar: GrammarItem;
  question: ClozeQuestion;
}

function shuffleArray<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

function toQueueItems(pairs: GrammarQuestionPair[]): ClozeQueueItem[] {
  return pairs.map((pair, idx) => ({
    key: `${pair.question.id}-init-${idx}`,
    grammar: pair.grammar,
    question: pair.question,
    isRetry: false,
    retryRound: 0
  }));
}

function isUnseenQuestion(questionId: string, srsMap: Record<string, SrsProgress>): boolean {
  const srs = srsMap[questionId];
  return !srs || (srs.correctCount === 0 && srs.wrongCount === 0);
}

/**
 * 세션 모드('category' | 'srs-review' | 'wrong-note' | 'single-grammar')에 따라
 * 맞춤형 빈칸 학습 문항 큐를 구성합니다.
 */
export function buildClozeSessionPlan(
  config: ClozeSessionConfig | null,
  srsMap: Record<string, SrsProgress>,
  wrongGrammarIds: string[],
  now: number = Date.now()
): ClozeSessionPlan {
  const effectiveConfig: ClozeSessionConfig = config ?? { mode: 'srs-review' };

  if (effectiveConfig.mode === 'category') {
    const categoryId = effectiveConfig.categoryId ?? 'time';
    const meta = CATEGORY_MAP[categoryId] ?? CATEGORY_MAP.time;
    const grammars = getGrammarsByCategory(categoryId);

    // 1) 아직 학습하지 않은 문법당 첫 번째 미학습 문항 우선 배치 (진도율·다양성 최적화)
    const unseenPrimary: GrammarQuestionPair[] = [];
    // 2) 나머지 미학습 문항
    const unseenSecondary: GrammarQuestionPair[] = [];
    // 3) 복습 주기가 도래한 문항
    const duePairs: { pair: GrammarQuestionPair; srs: SrsProgress }[] = [];
    // 4) 이미 학습했으나 아직 주기가 도래하지 않은 문항 (랜덤 복습 풀)
    const studiedNotDue: GrammarQuestionPair[] = [];

    for (const grammar of grammars) {
      let pickedFirstUnseen = false;
      for (const question of grammar.clozeQuestions) {
        if (isUnseenQuestion(question.id, srsMap)) {
          if (!pickedFirstUnseen) {
            unseenPrimary.push({ grammar, question });
            pickedFirstUnseen = true;
          } else {
            unseenSecondary.push({ grammar, question });
          }
        } else {
          const srs = srsMap[question.id];
          if (srs && srs.nextReviewAt <= now) {
            duePairs.push({ pair: { grammar, question }, srs });
          } else {
            studiedNotDue.push({ grammar, question });
          }
        }
      }
    }

    duePairs.sort((a, b) => {
      if (a.srs.stage !== b.srs.stage) {
        return a.srs.stage - b.srs.stage;
      }
      return a.srs.nextReviewAt - b.srs.nextReviewAt;
    });

    const totalAvailableCount =
      unseenPrimary.length + unseenSecondary.length + duePairs.length + studiedNotDue.length;
    const targetCount = Math.min(CATEGORY_SESSION_TARGET, totalAvailableCount);
    const minCount = Math.min(CATEGORY_SESSION_MIN, totalAvailableCount);

    const orderedPriority: GrammarQuestionPair[] = [
      ...unseenPrimary,
      ...unseenSecondary,
      ...duePairs.map((d) => d.pair)
    ];

    let selected: GrammarQuestionPair[];
    let subtitle: string;

    if (orderedPriority.length === 0) {
      // 모든 문항을 이미 학습했고 당장 도래한 복습이 없는 경우 -> 랜덤 복습 세트 구성
      selected = shuffleArray(studiedNotDue).slice(0, targetCount);
      subtitle = '모든 문항 학습 완료 · 랜덤 복습 세트';
    } else if (orderedPriority.length < minCount && studiedNotDue.length > 0) {
      const needed = targetCount - orderedPriority.length;
      selected = [...orderedPriority, ...shuffleArray(studiedNotDue).slice(0, needed)];
      subtitle =
        unseenPrimary.length + unseenSecondary.length > 0
          ? '미학습 문항 우선 + 랜덤 복습 문항 구성'
          : '복습 도래 문항 + 랜덤 복습 세트';
    } else {
      selected = orderedPriority.slice(0, targetCount);
      subtitle =
        unseenPrimary.length + unseenSecondary.length > 0
          ? '미학습 문항 우선 + 복습 도래 문항 세션'
          : '복습 주기가 도래한 문항 집중 점검';
    }

    return {
      mode: 'category',
      title: meta.title,
      subtitle,
      badgeText: meta.shortTitle,
      badgeClass: meta.badgeClass,
      items: toQueueItems(selected),
      emptyTitle: '이 카테고리에 등록된 문항이 아직 없어요',
      emptyDescription: '문법 데이터가 준비되면 이곳에서 바로 빈칸 학습을 시작할 수 있어요.'
    };
  }

  if (effectiveConfig.mode === 'srs-review') {
    const dueQuestions = getDueReviewQuestions(ALL_GRAMMARS, srsMap, now);
    const pairs: GrammarQuestionPair[] = dueQuestions.map(({ grammar, question }) => ({
      grammar,
      question
    }));

    return {
      mode: 'srs-review',
      title: '망각곡선 복습',
      subtitle: '영구 순환 간격 반복 · 잊기 직전 기억 인출',
      badgeText: 'SRS 복습',
      badgeClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
      items: toQueueItems(pairs),
      emptyTitle: '오늘 복습 대기 문항을 모두 비웠어요!',
      emptyDescription:
        '졸업 없는 영구 순환 망각곡선 스케줄에 따라 다음 복습 시점이 오면 다시 알려드릴게요.'
    };
  }

  if (effectiveConfig.mode === 'wrong-note') {
    const wrongSet = new Set(wrongGrammarIds);
    const wrongGrammars = ALL_GRAMMARS.filter((g) => wrongSet.has(g.id));
    const pairs: GrammarQuestionPair[] = [];

    for (const grammar of wrongGrammars) {
      for (const question of grammar.clozeQuestions) {
        pairs.push({ grammar, question });
      }
    }

    // 틀린 횟수가 많거나 Stage가 낮은 문항부터 우선 배치
    pairs.sort((a, b) => {
      const srsA = srsMap[a.question.id];
      const srsB = srsMap[b.question.id];
      const stageA = srsA?.stage ?? 0;
      const stageB = srsB?.stage ?? 0;
      if (stageA !== stageB) {
        return stageA - stageB;
      }
      const wrongA = srsA?.wrongCount ?? 0;
      const wrongB = srsB?.wrongCount ?? 0;
      return wrongB - wrongA;
    });

    return {
      mode: 'wrong-note',
      title: '오답 노트 집중 훈련',
      subtitle: '헷갈렸던 문법을 직접 타이핑해 완전히 내 것으로',
      badgeText: '오답 노트',
      badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
      items: toQueueItems(pairs),
      emptyTitle: '현재 오답 노트에 남은 문법이 없어요!',
      emptyDescription:
        '틀린 문항 없이 탄탄하게 학습 중이에요. 카테고리 학습이나 망각곡선 복습을 이어가 볼까요?'
    };
  }

  // 'single-grammar'
  const targetGrammar = effectiveConfig.grammarId
    ? getGrammarById(effectiveConfig.grammarId)
    : undefined;
  const singlePairs: GrammarQuestionPair[] = targetGrammar
    ? targetGrammar.clozeQuestions.map((question) => ({
        grammar: targetGrammar,
        question
      }))
    : [];

  const categoryMeta = targetGrammar ? CATEGORY_MAP[targetGrammar.categoryId] : undefined;

  return {
    mode: 'single-grammar',
    title: '단일 문법 집중 연습',
    subtitle: targetGrammar
      ? `「${targetGrammar.meaning}」 예문 직접 입력 훈련`
      : '선택한 문법의 모든 빈칸 예문을 연습합니다',
    badgeText: categoryMeta ? categoryMeta.shortTitle : '집중 연습',
    badgeClass:
      categoryMeta?.badgeClass ??
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    items: toQueueItems(singlePairs),
    emptyTitle: '선택한 문법 문항을 찾을 수 없어요',
    emptyDescription: '문법 사전이나 홈에서 다시 문법을 선택해 주세요.'
  };
}
