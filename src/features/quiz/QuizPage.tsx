import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  XCircle
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ALL_GRAMMARS, GRAMMARS_BY_CATEGORY, getGrammarById } from '../../data';
import {
  CATEGORIES,
  CATEGORY_MAP,
  QUIZ_UNLOCK_THRESHOLD
} from '../../constants/categories';
import { getCategoryProgress } from '../../lib/srsEngine';
import { speakJapanese } from '../../lib/tts';
import { FuriganaText } from '../../components/FuriganaText';
import { TtsButton } from '../../components/TtsButton';
import { CategoryId, GrammarItem, McqQuestion } from '../../types/grammar';

interface QuizQuestionBundle {
  grammar: GrammarItem;
  question: McqQuestion;
}

interface ActiveQuizSession {
  quizKey: string;
  title: string;
  subtitle: string;
  isPracticePreview: boolean;
  items: QuizQuestionBundle[];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildCompletedSentence(sentenceWithBlank: string, answerChoice: string): string {
  const cleanChoice = answerChoice.replace(/^[~〜]/, '');
  if (sentenceWithBlank.includes('___')) {
    return sentenceWithBlank.replace('___', cleanChoice);
  }
  return sentenceWithBlank;
}

export function QuizPage() {
  const srsMap = useAppStore((s) => s.srsMap);
  const quizBestScores = useAppStore((s) => s.quizBestScores);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const settings = useAppStore((s) => s.settings);
  const startClozeSession = useAppStore((s) => s.startClozeSession);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const recordMcqResult = useAppStore((s) => s.recordMcqResult);

  const [quizSession, setQuizSession] = useState<ActiveQuizSession | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showTranslationHint, setShowTranslationHint] = useState(false);
  const [answersLog, setAnswersLog] = useState<
    { grammarId: string; questionId: string; selected: number; isCorrect: boolean }[]
  >([]);
  const [isFinished, setIsFinished] = useState(false);

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  // Compute progress & unlock state for all 10 categories
  const categoryStatuses = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const grammars = GRAMMARS_BY_CATEGORY[cat.id] ?? [];
      const progress = getCategoryProgress(grammars, srsMap);
      const bestScore = quizBestScores[cat.id];
      return {
        category: cat,
        grammars,
        progress,
        bestScore
      };
    });
  }, [srsMap, quizBestScores]);

  const unlockedCategoryStatuses = useMemo(
    () => categoryStatuses.filter((c) => c.progress.isQuizUnlocked),
    [categoryStatuses]
  );

  const randomMockBest = quizBestScores['random-mock'];

  const launchSession = (session: ActiveQuizSession) => {
    if (session.items.length === 0) return;
    setQuizSession(session);
    setCurrentIndex(0);
    setSelectedChoice(null);
    setShowTranslationHint(false);
    setAnswersLog([]);
    setIsFinished(false);
  };

  const handleStartCategoryQuiz = (categoryId: CategoryId) => {
    const catMeta = CATEGORY_MAP[categoryId];
    const grammars = GRAMMARS_BY_CATEGORY[categoryId] ?? [];
    const pool: QuizQuestionBundle[] = [];
    for (const g of grammars) {
      for (const q of g.mcqQuestions) {
        pool.push({ grammar: g, question: q });
      }
    }
    const items = shuffleArray(pool).slice(0, 15);
    launchSession({
      quizKey: categoryId,
      title: `${catMeta.title} 실전 퀴즈`,
      subtitle: `${catMeta.shortTitle} 4지선다 실전 테스트`,
      isPracticePreview: false,
      items
    });
  };

  const handleStartRandomMock = () => {
    const pool: QuizQuestionBundle[] = [];
    for (const status of unlockedCategoryStatuses) {
      for (const g of status.grammars) {
        for (const q of g.mcqQuestions) {
          pool.push({ grammar: g, question: q });
        }
      }
    }
    const items = shuffleArray(pool).slice(0, 15);
    launchSession({
      quizKey: 'random-mock',
      title: 'JLPT N3 실전 랜덤 모의고사',
      subtitle: `해금된 ${unlockedCategoryStatuses.length}개 카테고리 통합 출제`,
      isPracticePreview: false,
      items
    });
  };

  const handleStartPreviewQuiz = () => {
    const pool: QuizQuestionBundle[] = [];
    for (const g of ALL_GRAMMARS) {
      for (const q of g.mcqQuestions) {
        pool.push({ grammar: g, question: q });
      }
    }
    const items = shuffleArray(pool).slice(0, 5);
    launchSession({
      quizKey: 'preview-practice',
      title: '4지선다 맛보기 체험 (5문항)',
      subtitle: '체험 모드 · 정식 점수 기록에는 반영되지 않습니다',
      isPracticePreview: true,
      items
    });
  };

  const handleExitQuiz = () => {
    setQuizSession(null);
    setIsFinished(false);
    setSelectedChoice(null);
    setAnswersLog([]);
  };

  const handleSelectChoice = (choiceIdx: number) => {
    if (!quizSession || selectedChoice !== null) return;
    const currentItem = quizSession.items[currentIndex];
    if (!currentItem) return;

    const isCorrect = choiceIdx === currentItem.question.correctIndex;
    setSelectedChoice(choiceIdx);
    setAnswersLog((prev) => [
      ...prev,
      {
        grammarId: currentItem.grammar.id,
        questionId: currentItem.question.id,
        selected: choiceIdx,
        isCorrect
      }
    ]);

    if (settings.autoPlayTtsOnAnswer) {
      const answerText = currentItem.question.choices[currentItem.question.correctIndex];
      const completed = buildCompletedSentence(
        currentItem.question.sentenceWithBlank,
        answerText
      );
      speakJapanese(completed, settings.ttsRate);
    }
  };

  const handleNextOrFinish = () => {
    if (!quizSession) return;
    const isLast = currentIndex + 1 >= quizSession.items.length;

    if (!isLast) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedChoice(null);
      setShowTranslationHint(false);
      return;
    }

    // Finish session & record official MCQ result if not preview mode
    const total = quizSession.items.length;
    const score = answersLog.filter((a) => a.isCorrect).length;
    const wrongIds = Array.from(
      new Set(answersLog.filter((a) => !a.isCorrect).map((a) => a.grammarId))
    );

    if (!quizSession.isPracticePreview) {
      recordMcqResult(quizSession.quizKey, score, total, wrongIds);
    }

    setIsFinished(true);
  };

  // ============================================================================
  // 1) Quiz Result Screen
  // ============================================================================
  if (quizSession && isFinished) {
    const total = quizSession.items.length;
    const score = answersLog.filter((a) => a.isCorrect).length;
    const accuracy = total > 0 ? Math.round((score / total) * 100) : 0;
    const wrongGrammarIdsInQuiz = Array.from(
      new Set(answersLog.filter((a) => !a.isCorrect).map((a) => a.grammarId))
    );

    const gradeMessage =
      accuracy === 100
        ? '완벽합니다! JLPT N3 실전 만점 달성!'
        : accuracy >= 80
          ? '훌륭해요! 안정적인 N3 합격권 실력입니다.'
          : accuracy >= 60
            ? '좋은 흐름이에요! 헷갈린 유사 문법만 다시 점검해 봐요.'
            : '오답 문법을 빈칸 입력으로 복습하면 금방 도약할 수 있어요!';

    return (
      <div className="space-y-4 pb-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm text-center space-y-4">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 mx-auto">
            <Trophy className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {quizSession.title}
            </span>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 pt-1">
              {score} <span className="text-lg font-semibold text-slate-400">/ {total}점</span>
            </div>
            <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              정답률 {accuracy}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
              {gradeMessage}
            </p>
            {quizSession.isPracticePreview && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 pt-1">
                * 맛보기 체험 모드는 최고 점수 및 오답노트 정식 기록에 저장되지 않습니다.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                if (quizSession.quizKey === 'random-mock') {
                  handleStartRandomMock();
                } else if (quizSession.isPracticePreview) {
                  handleStartPreviewQuiz();
                } else {
                  handleStartCategoryQuiz(quizSession.quizKey as CategoryId);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              다시 도전하기
            </button>
            <button
              type="button"
              onClick={handleExitQuiz}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
            >
              퀴즈 목록으로
            </button>
          </div>
        </section>

        {/* Wrong Grammars Review List */}
        {wrongGrammarIdsInQuiz.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                이번 퀴즈에서 틀린 문법 ({wrongGrammarIdsInQuiz.length})
              </h2>
              {!quizSession.isPracticePreview && (
                <button
                  type="button"
                  onClick={() => {
                    handleExitQuiz();
                    startClozeSession({ mode: 'wrong-note' });
                  }}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  오답 빈칸 복습하기 →
                </button>
              )}
            </div>

            <div className="space-y-2">
              {wrongGrammarIdsInQuiz.map((gid) => {
                const g = getGrammarById(gid);
                if (!g) return null;
                const isBookmarked = bookmarkSet.has(g.id);
                return (
                  <div
                    key={g.id}
                    onClick={() => openGrammarModal(g.id)}
                    className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 flex items-center justify-between gap-2 cursor-pointer hover:border-rose-300 transition"
                  >
                    <div className="min-w-0">
                      <div className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                        {g.expression}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {g.meaning} · <span className="text-slate-400">{g.connection}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(g.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 shrink-0"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isBookmarked ? 'fill-amber-400 text-amber-500' : ''
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ============================================================================
  // 2) Active Quiz Solving Screen
  // ============================================================================
  if (quizSession) {
    const currentItem = quizSession.items[currentIndex];
    if (!currentItem) return null;

    const { grammar, question: q } = currentItem;
    const isAnswered = selectedChoice !== null;
    const isCorrect = selectedChoice === q.correctIndex;
    const progressPercent = Math.round(((currentIndex + 1) / quizSession.items.length) * 100);
    const completedSentence = buildCompletedSentence(
      q.sentenceWithBlank,
      q.choices[q.correctIndex]
    );
    const isBookmarked = bookmarkSet.has(grammar.id);

    return (
      <div className="space-y-4 pb-6">
        {/* Quiz Top Progress Bar */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={handleExitQuiz}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              나가기
            </button>

            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
              {quizSession.title}
            </span>

            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
              {currentIndex + 1} / {quizSession.items.length}
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </section>

        {/* Question Card with Word-Click Dictionary Enabled */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              Q{currentIndex + 1}. 빈칸에 가장 알맞은 표현을 고르세요
            </span>

            {isAnswered ? (
              <TtsButton text={completedSentence} size="sm" />
            ) : (
              <button
                type="button"
                onClick={() => setShowTranslationHint((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 bg-slate-50 dark:bg-slate-800 transition"
              >
                {showTranslationHint ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> 해석 숨기기
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> 해석 힌트
                  </>
                )}
              </button>
            )}
          </div>

          {/* Japanese Sentence with Interactive Word Click */}
          <div className="py-3 px-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="font-jp text-lg leading-loose font-medium text-slate-900 dark:text-slate-100">
              <FuriganaText
                text={q.sentenceWithBlank}
                enableWordClick={true}
                contextGrammar={grammar}
                exampleTranslation={q.translation}
              />
            </div>

            {(isAnswered || showTranslationHint) && (
              <p className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-600 dark:text-slate-300">
                {q.translation}
              </p>
            )}
          </div>

          <p className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>예문 속 단어를 누르면 뜻·품사·한자를 보고 단어장에 담을 수 있어요</span>
          </p>

          {/* 4-Choice Options */}
          <div className="space-y-2 pt-1">
            {q.choices.map((choice, idx) => {
              const isSelected = selectedChoice === idx;
              const isRightChoice = idx === q.correctIndex;

              let buttonStyle =
                'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20';

              if (isAnswered) {
                if (isRightChoice) {
                  buttonStyle =
                    'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/40';
                } else if (isSelected && !isRightChoice) {
                  buttonStyle =
                    'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200 ring-1 ring-rose-500/40';
                } else {
                  buttonStyle =
                    'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/60 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-75';
                }
              }

              return (
                <button
                  key={`${q.id}-choice-${idx}`}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectChoice(idx)}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition ${buttonStyle}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        isAnswered && isRightChoice
                          ? 'bg-emerald-600 text-white'
                          : isAnswered && isSelected && !isRightChoice
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="font-jp text-sm font-bold">
                      <FuriganaText text={choice} />
                    </span>
                  </div>

                  {isAnswered && isRightChoice && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  {isAnswered && isSelected && !isRightChoice && (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Immediate Feedback & Detailed Explanation Card */}
        {isAnswered && (
          <section
            className={`rounded-2xl border p-4 shadow-sm space-y-3 ${
              isCorrect
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                )}
                <span
                  className={`text-sm font-extrabold ${
                    isCorrect
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {isCorrect ? '정답입니다!' : '아쉬워요! 해설을 확인해 보세요'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleBookmark(grammar.id)}
                  aria-label="북마크 토글"
                  className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700 text-slate-500 hover:text-amber-500 transition"
                >
                  <Star
                    className={`w-4 h-4 ${
                      isBookmarked ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openGrammarModal(grammar.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-white transition"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  문법 상세
                </button>
              </div>
            </div>

            {/* Core Grammar Summary */}
            <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                  <FuriganaText text={grammar.expression} />
                </span>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  {grammar.meaning}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                접속: {grammar.connection}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                {q.explanation}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNextOrFinish}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <span>
                {currentIndex + 1 >= quizSession.items.length
                  ? '퀴즈 결과 확인하기'
                  : '다음 문제'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        )}
      </div>
    );
  }

  // ============================================================================
  // 3) Main Quiz Dashboard (Unlock System + Random Mock Exam)
  // ============================================================================
  const unlockPercentLabel = Math.round(QUIZ_UNLOCK_THRESHOLD * 100);

  return (
    <div className="space-y-4 pb-6">
      {/* Random Mock Exam Hero Card */}
      <section className="rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white p-5 shadow-md space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold backdrop-blur-sm">
              <Shuffle className="w-3.5 h-3.5" />
              <span>JLPT N3 실전 대비</span>
            </div>
            <h1 className="text-lg font-extrabold tracking-tight">
              전체 랜덤 실전 모의고사
            </h1>
            <p className="text-xs text-indigo-100/90 leading-relaxed">
              빈칸 직접 입력으로 <strong>{unlockPercentLabel}% 이상</strong> 학습해 해금한
              카테고리들에서 15문항을 무작위로 출제합니다.
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6 text-amber-300" />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs bg-black/15 rounded-xl px-3.5 py-2.5">
          <span>
            해금된 출제 카테고리:{' '}
            <strong className="text-amber-300">
              {unlockedCategoryStatuses.length} / {CATEGORIES.length}개
            </strong>
          </span>
          {randomMockBest ? (
            <span className="font-bold text-emerald-300">
              최고 기록 {randomMockBest.score}/{randomMockBest.total}점
            </span>
          ) : (
            <span className="text-indigo-200">첫 기록 도전 대기</span>
          )}
        </div>

        {unlockedCategoryStatuses.length > 0 ? (
          <button
            type="button"
            onClick={handleStartRandomMock}
            className="w-full py-3 px-4 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Play className="w-4 h-4 fill-indigo-700" />
            <span>해금 범위 랜덤 모의고사 시작 (15문항)</span>
          </button>
        ) : (
          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-white/10 border border-white/15 text-xs text-indigo-100 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                아직 {unlockPercentLabel}% 이상 해금된 카테고리가 없습니다. 아래 카테고리에서
                빈칸 학습을 먼저 진행해 해금해 보세요!
              </span>
            </div>
            {ALL_GRAMMARS.length > 0 && (
              <button
                type="button"
                onClick={handleStartPreviewQuiz}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>맛보기 연습 모드로 5문항 먼저 체험하기 (기록 미반영)</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Category 80% Unlock Cards */}
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          카테고리별 실전 4지선다 ({unlockedCategoryStatuses.length}/{CATEGORIES.length} 해금)
        </h2>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          빈칸 진도 {unlockPercentLabel}% 달성 시 해금
        </span>
      </div>

      <div className="space-y-3">
        {categoryStatuses.map(({ category, progress, bestScore }) => {
          const unlocked = progress.isQuizUnlocked;

          return (
            <div
              key={category.id}
              className={`rounded-2xl border p-4 shadow-sm transition ${
                unlocked
                  ? 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800/80'
                  : 'bg-slate-50/90 dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800'
              }`}
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${category.badgeClass}`}
                    >
                      {category.title}
                    </span>

                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                        <Unlock className="w-3 h-3" />
                        해금 완료
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        <Lock className="w-3 h-3" />
                        잠김 ({progress.percentage}%)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {category.description}
                  </p>
                </div>

                {unlocked && bestScore && (
                  <div className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-right shrink-0">
                    <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      최고 점수
                    </div>
                    <div className="text-xs font-extrabold text-amber-800 dark:text-amber-300">
                      {bestScore.score} / {bestScore.total}
                    </div>
                  </div>
                )}
              </div>

              {/* Progress Gauge with 80% Threshold Marker */}
              <div className="space-y-1.5 mb-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    빈칸 학습 진도:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {progress.learnedGrammars} / {progress.totalGrammars}개
                    </strong>{' '}
                    ({progress.percentage}%)
                  </span>

                  {!unlocked ? (
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      해금까지 빈칸 학습 {progress.remainingToUnlock}개 문법 남음
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {unlockPercentLabel}% 목표 달성!
                    </span>
                  )}
                </div>

                <div className="relative w-full h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      unlocked
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-indigo-500 dark:bg-indigo-400'
                    }`}
                    style={{ width: `${Math.min(100, progress.percentage)}%` }}
                  />
                  {/* 80% Unlock Marker Line */}
                  <div
                    title="80% 실전 퀴즈 해금 기준선"
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-900/40 dark:bg-white/50"
                    style={{ left: `${unlockPercentLabel}%` }}
                  />
                </div>
              </div>

              {/* Action Button */}
              {unlocked ? (
                <button
                  type="button"
                  onClick={() => handleStartCategoryQuiz(category.id)}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>4지선다 실전 퀴즈 시작</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    startClozeSession({ mode: 'category', categoryId: category.id })
                  }
                  className="w-full py-2.5 px-3.5 rounded-xl bg-white hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  <span>빈칸 학습하러 가기</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default QuizPage;
