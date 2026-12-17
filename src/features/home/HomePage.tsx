import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  GitBranch,
  Lightbulb,
  Lock,
  MessageCircleHeart,
  RefreshCw,
  SearchCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Unlock
} from 'lucide-react';
import { CATEGORIES } from '../../constants/categories';
import { ALL_GRAMMARS, getGrammarsByCategory } from '../../data';
import {
  formatRelativeReviewTime,
  getCategoryProgress,
  getDueReviewQuestions,
  isWeakVocab
} from '../../lib/srsEngine';
import { useAppStore } from '../../store/useAppStore';

const CATEGORY_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Clock,
  Lightbulb,
  GitBranch,
  ArrowLeftRight,
  SearchCheck,
  Flame,
  SlidersHorizontal,
  Sparkles,
  Target,
  MessageCircleHeart
};

const PROGRESS_BAR_COLOR_MAP: Record<string, string> = {
  indigo: 'bg-indigo-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
  orange: 'bg-orange-500',
  cyan: 'bg-cyan-500',
  teal: 'bg-teal-500',
  blue: 'bg-blue-500',
  fuchsia: 'bg-fuchsia-500'
};

function getLocalTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function HomePage() {
  const srsMap = useAppStore((s) => s.srsMap);
  const vocabMap = useAppStore((s) => s.vocabMap);
  const dailyRecords = useAppStore((s) => s.dailyRecords);
  const wrongGrammarIds = useAppStore((s) => s.wrongGrammarIds);
  const settings = useAppStore((s) => s.settings);
  const startClozeSession = useAppStore((s) => s.startClozeSession);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const dueQuestions = useMemo(
    () => getDueReviewQuestions(ALL_GRAMMARS, srsMap),
    [srsMap]
  );

  const overallProgress = useMemo(
    () => getCategoryProgress(ALL_GRAMMARS, srsMap),
    [srsMap]
  );

  const srsEntries = useMemo(() => Object.values(srsMap), [srsMap]);

  const nextUpcomingReviewAt = useMemo(() => {
    if (srsEntries.length === 0) return null;
    const futureTimes = srsEntries
      .map((item) => item.nextReviewAt)
      .filter((ts) => ts > Date.now());
    if (futureTimes.length === 0) return null;
    return Math.min(...futureTimes);
  }, [srsEntries]);

  const todayStats = useMemo(() => {
    const localKey = getLocalTodayKey();
    const utcKey = new Date().toISOString().slice(0, 10);
    const rec = dailyRecords[localKey] ?? dailyRecords[utcKey];
    const grammarSolved = (rec?.clozeSolved ?? 0) + (rec?.mcqSolved ?? 0);
    const vocabReviewed = rec?.vocabReviewed ?? 0;
    return { grammarSolved, vocabReviewed };
  }, [dailyRecords]);

  const { weakVocabCount, savedVocabCount } = useMemo(() => {
    const items = Object.values(vocabMap);
    return {
      weakVocabCount: items.filter((v) => isWeakVocab(v)).length,
      savedVocabCount: items.filter((v) => v.inMyVocab).length
    };
  }, [vocabMap]);

  const categoryCards = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const grammars = getGrammarsByCategory(cat.id);
      const progress = getCategoryProgress(grammars, srsMap);
      const catDueCount = getDueReviewQuestions(grammars, srsMap).length;
      return {
        cat,
        grammarsCount: grammars.length,
        progress,
        catDueCount
      };
    });
  }, [srsMap]);

  const unlockedCategoriesCount = categoryCards.filter(
    (c) => c.progress.isQuizUnlocked
  ).length;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* 1. Forgetting Curve SRS Review Hero Card */}
      {dueQuestions.length > 0 ? (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 text-white p-5 shadow-lg shadow-indigo-500/25">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15 backdrop-blur-xs">
                <RefreshCw className="w-3 h-3" />
                오늘의 망각곡선 복습 도래
              </span>
              <h2 className="mt-2.5 text-xl font-extrabold tracking-tight leading-snug">
                잊기 직전의 문법{' '}
                <span className="underline decoration-amber-300 decoration-2 underline-offset-4">
                  {dueQuestions.length}문항
                </span>
                이 기다리고 있어요!
              </h2>
              <p className="mt-1.5 text-xs text-indigo-100/90 leading-relaxed">
                직접 타이핑해 인출하면 기억 주기가 다음 단계로 늘어나고, 틀린 문항은 1시간 뒤부터 다시 탄탄하게 다져 드려요.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => startClozeSession({ mode: 'srs-review' })}
            className="mt-4 w-full py-3.5 px-4 rounded-2xl bg-white text-indigo-700 hover:bg-indigo-50 active:scale-[0.99] font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition"
          >
            <span>망각곡선 복습 시작 ({dueQuestions.length}문항)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      ) : (
        <section className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 dark:from-emerald-600 dark:to-teal-700 text-white p-5 shadow-lg shadow-emerald-500/20">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20">
                  복습 대기 0문항
                </span>
                {nextUpcomingReviewAt !== null && (
                  <span className="text-[11px] font-semibold text-emerald-50">
                    다음 복습: {formatRelativeReviewTime(nextUpcomingReviewAt)}
                  </span>
                )}
              </div>

              <h2 className="mt-1.5 text-lg font-extrabold tracking-tight">
                {srsEntries.length > 0
                  ? '오늘의 망각곡선 복습을 모두 마쳤어요!'
                  : '첫 빈칸 학습으로 망각곡선 복습을 시작해 보세요!'}
              </h2>
              <p className="mt-1 text-xs text-emerald-50/95 leading-relaxed">
                졸업 없는 10단계 영구 순환 복습(최대 {settings.maxSrsIntervalDays}일 주기)으로 다 외운 문법도 잊을 만할 때 다시 챙겨 드립니다.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2. Overall N3 150 Grammar Progress & Today's Study Stats */}
      <section className="rounded-3xl bg-white dark:bg-slate-800/80 p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-3.5">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                JLPT N3 전체 문법 마스터 진도
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                카테고리별 80% 이상 학습 시 4지선다 실전 퀴즈 해금 ({unlockedCategoriesCount}/10 해금)
              </p>
            </div>
            <div className="text-right">
              <span className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                {overallProgress.percentage}%
              </span>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {overallProgress.learnedGrammars} / {overallProgress.totalGrammars} 문법
              </p>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-700/70 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
              style={{ width: `${Math.min(100, overallProgress.percentage)}%` }}
            />
          </div>
        </div>

        {/* Today's Count + Wrong Grammar Note Quick Row */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 border border-slate-200/60 dark:border-slate-700/50">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              오늘 학습한 문항
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {todayStats.grammarSolved}문항
              </span>
              {todayStats.vocabReviewed > 0 && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  · 단어 {todayStats.vocabReviewed}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (wrongGrammarIds.length > 0) {
                startClozeSession({ mode: 'wrong-note' });
              } else {
                setActiveTab('records');
              }
            }}
            className="rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900 px-3.5 py-2.5 border border-slate-200/60 dark:border-slate-700/50 text-left transition active:scale-[0.98]"
          >
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              문법 오답노트
            </span>
            <div className="mt-0.5 flex items-center justify-between">
              <span className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                {wrongGrammarIds.length}개
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                {wrongGrammarIds.length > 0 ? '복습' : '기록'}
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Weak Vocabulary Shortcut Mini Banner */}
      <button
        type="button"
        onClick={() => setActiveTab('vocab')}
        className="w-full rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-rose-50 dark:from-amber-950/40 dark:via-orange-950/35 dark:to-rose-950/40 border border-amber-200/80 dark:border-amber-800/60 px-4 py-3 flex items-center justify-between gap-3 text-left hover:brightness-[0.99] active:scale-[0.99] transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                자주 틀리는 단어장
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500 text-white">
                {weakVocabCount}개
              </span>
              {savedVocabCount > 0 && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  · 내 단어장 {savedVocabCount}개
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
              {weakVocabCount > 0
                ? '헷갈리는 단어를 집중 퀴즈로 3연속 정답 달성해 극복해 보세요!'
                : '예문 속 모르는 단어를 탭해 뜻·한자를 보고 단어장에 담아 보세요!'}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
      </button>

      {/* 4. 10 Meaning-based Category Cards List */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            의미별 N3 핵심 문법 (10개 카테고리)
          </h3>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            탭하여 빈칸 학습 시작
          </span>
        </div>

        <div className="space-y-2.5">
          {categoryCards.map(({ cat, progress, catDueCount }) => {
            const IconComponent = CATEGORY_ICON_MAP[cat.iconName] ?? Sparkles;
            const barColor =
              PROGRESS_BAR_COLOR_MAP[cat.accentColor] ?? 'bg-indigo-500';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  startClozeSession({ mode: 'category', categoryId: cat.id })
                }
                className="w-full text-left rounded-3xl bg-white dark:bg-slate-800/80 hover:bg-slate-50/90 dark:hover:bg-slate-800 p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs transition active:scale-[0.99] group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${cat.badgeClass}`}
                    >
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                          {cat.title}
                        </h4>
                        {catDueCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            복습 {catDueCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {cat.description}
                      </p>
                    </div>
                  </div>

                  {/* 80% Quiz Unlock Badge */}
                  <div className="shrink-0">
                    {progress.isQuizUnlocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                        <Unlock className="w-3 h-3" />
                        퀴즈 해금
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-700/70 dark:text-slate-300">
                        <Lock className="w-3 h-3" />
                        80% 해금
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar & Percentage */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      학습 진도 {progress.learnedGrammars}/{progress.totalGrammars}개 ({progress.percentage}%)
                    </span>
                    <span className="font-medium text-slate-400 dark:text-slate-500">
                      {progress.isQuizUnlocked
                        ? '실전 4지선다 퀴즈 가능!'
                        : `퀴즈 해금까지 ${progress.remainingToUnlock}개 남음`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all duration-500`}
                      style={{ width: `${Math.min(100, progress.percentage)}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
