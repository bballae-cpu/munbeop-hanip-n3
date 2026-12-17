import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Layers,
  ListChecks,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  X,
  XCircle
} from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { TtsButton } from '../../components/TtsButton';
import { WEAK_VOCAB_RECOVERY_STREAK } from '../../constants/srsIntervals';
import { ALL_EXTRACTED_VOCAB, getGrammarById } from '../../data';
import { isWeakVocab } from '../../lib/srsEngine';
import { useAppStore } from '../../store/useAppStore';
import { PartOfSpeech } from '../../types/grammar';
import {
  extractedItemToQuizTarget,
  getPosBadgeClass,
  getShortPosLabel,
  QuizVocabTarget,
  quizTargetToSaveInput,
  savedItemToQuizTarget,
  shuffleArray,
  VocabQuizMode,
  VocabQuizSource
} from './vocabUtils';

export interface VocabQuizModalProps {
  isOpen: boolean;
  initialSource?: VocabQuizSource;
  onClose: () => void;
}

interface McqChoice {
  id: string;
  pos: PartOfSpeech;
  meaning: string;
  isCorrect: boolean;
}

interface AttemptRecord {
  word: QuizVocabTarget;
  isCorrect: boolean;
  recoveredWeak: boolean;
  enteredWeak: boolean;
}

interface QuizToast {
  type: 'recovered' | 'weak-added' | 'manual-streak';
  wordId: string;
  baseForm: string;
  message: string;
}

const FALLBACK_DISTRACTORS: { id: string; pos: PartOfSpeech; meaning: string }[] = [
  { id: 'fb-1', pos: '명사', meaning: '영향, 여파' },
  { id: 'fb-2', pos: '5단동사(1류)', meaning: '서두르다, 재촉하다' },
  { id: 'fb-3', pos: '1단동사(2류)', meaning: '포기하다, 단념하다' },
  { id: 'fb-4', pos: 'い형용사', meaning: '아깝다, 분하다' },
  { id: 'fb-5', pos: 'な형용사', meaning: '무사함, 평온함' },
  { id: 'fb-6', pos: '부사', meaning: '모처럼, 일부러' },
  { id: 'fb-7', pos: '명사', meaning: '계기, 동기' },
  { id: 'fb-8', pos: '5단동사(1류)', meaning: '망설이다, 주저하다' }
];

const RANDOM_QUIZ_COUNT = 15;

export function VocabQuizModal({
  isOpen,
  initialSource = 'my-vocab',
  onClose
}: VocabQuizModalProps) {
  const vocabMap = useAppStore((s) => s.vocabMap);
  const settings = useAppStore((s) => s.settings);
  const recordVocabQuizAttempt = useAppStore((s) => s.recordVocabQuizAttempt);
  const saveWordToMyVocab = useAppStore((s) => s.saveWordToMyVocab);
  const removeVocabFromMyList = useAppStore((s) => s.removeVocabFromMyList);
  const updateVocabItem = useAppStore((s) => s.updateVocabItem);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [selectedSource, setSelectedSource] = useState<VocabQuizSource>(initialSource);
  const [quizMode, setQuizMode] = useState<VocabQuizMode>('mcq');
  const [showReadingHint, setShowReadingHint] = useState<boolean>(settings.showFurigana);

  const [questions, setQuestions] = useState<QuizVocabTarget[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [isCardRevealed, setIsCardRevealed] = useState(false);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [toast, setToast] = useState<QuizToast | null>(null);

  const savedValues = useMemo(() => Object.values(vocabMap), [vocabMap]);
  const myVocabItems = useMemo(
    () => savedValues.filter((item) => item.inMyVocab),
    [savedValues]
  );
  const weakVocabItems = useMemo(
    () => savedValues.filter((item) => isWeakVocab(item)),
    [savedValues]
  );

  // Sync initial source when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setPhase('setup');
    setShowReadingHint(settings.showFurigana);
    setToast(null);

    if (initialSource === 'weak-vocab' && weakVocabItems.length > 0) {
      setSelectedSource('weak-vocab');
    } else if (initialSource === 'my-vocab' && myVocabItems.length > 0) {
      setSelectedSource('my-vocab');
    } else if (initialSource === 'n3-random') {
      setSelectedSource('n3-random');
    } else if (weakVocabItems.length > 0 && initialSource === 'weak-vocab') {
      setSelectedSource('weak-vocab');
    } else if (myVocabItems.length > 0) {
      setSelectedSource('my-vocab');
    } else {
      setSelectedSource('n3-random');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialSource]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Combined distractor pool
  const distractorPool = useMemo(() => {
    const map = new Map<string, { id: string; pos: PartOfSpeech; meaning: string }>();
    for (const item of savedValues) {
      map.set(item.id, { id: item.id, pos: item.pos, meaning: item.meaning });
    }
    for (const ex of ALL_EXTRACTED_VOCAB) {
      if (!map.has(ex.id)) {
        map.set(ex.id, { id: ex.id, pos: ex.pos, meaning: ex.meaning });
      }
    }
    for (const fb of FALLBACK_DISTRACTORS) {
      if (!map.has(fb.id)) {
        map.set(fb.id, fb);
      }
    }
    return Array.from(map.values());
  }, [savedValues]);

  const currentWord = questions[currentIndex] ?? null;

  // Generate 4 choices for currentWord
  const currentChoices: McqChoice[] = useMemo(() => {
    if (!currentWord) return [];
    const normalizedAnswerMeaning = currentWord.meaning.trim();
    const candidates = distractorPool.filter(
      (c) => c.id !== currentWord.id && c.meaning.trim() !== normalizedAnswerMeaning
    );

    const samePos = shuffleArray(candidates.filter((c) => c.pos === currentWord.pos));
    const diffPos = shuffleArray(candidates.filter((c) => c.pos !== currentWord.pos));

    const picked: { id: string; pos: PartOfSpeech; meaning: string }[] = [];
    const usedMeanings = new Set<string>([normalizedAnswerMeaning]);

    for (const cand of [...samePos, ...diffPos]) {
      const m = cand.meaning.trim();
      if (!usedMeanings.has(m)) {
        usedMeanings.add(m);
        picked.push(cand);
      }
      if (picked.length === 3) break;
    }

    const choices: McqChoice[] = [
      {
        id: currentWord.id,
        pos: currentWord.pos,
        meaning: currentWord.meaning,
        isCorrect: true
      },
      ...picked.map((p) => ({
        id: p.id,
        pos: p.pos,
        meaning: p.meaning,
        isCorrect: false
      }))
    ];

    return shuffleArray(choices);
  }, [currentWord, distractorPool]);

  if (!isOpen) return null;

  const startQuizWithTargets = (targets: QuizVocabTarget[]) => {
    if (targets.length === 0) return;
    setQuestions(targets);
    setCurrentIndex(0);
    setSelectedChoiceIdx(null);
    setIsCardRevealed(false);
    setAttempts([]);
    setToast(null);
    setPhase('playing');
  };

  const handleStartQuiz = () => {
    let pool: QuizVocabTarget[] = [];
    if (selectedSource === 'my-vocab') {
      pool = shuffleArray(myVocabItems.map(savedItemToQuizTarget));
    } else if (selectedSource === 'weak-vocab') {
      pool = shuffleArray(weakVocabItems.map(savedItemToQuizTarget));
    } else {
      const merged = ALL_EXTRACTED_VOCAB.map((ex) => {
        const saved = vocabMap[ex.id];
        return saved ? savedItemToQuizTarget(saved) : extractedItemToQuizTarget(ex);
      });
      pool = shuffleArray(merged).slice(0, RANDOM_QUIZ_COUNT);
    }
    startQuizWithTargets(pool);
  };

  const evaluateAndRecord = (word: QuizVocabTarget, isCorrect: boolean) => {
    const beforeState = useAppStore.getState().vocabMap[word.id];
    const wasWeak = beforeState ? isWeakVocab(beforeState) : false;
    const prevConsecutive = beforeState?.consecutiveCorrect ?? 0;

    recordVocabQuizAttempt(word.id, isCorrect, quizTargetToSaveInput(word));

    const afterState = useAppStore.getState().vocabMap[word.id];
    const nowWeak = afterState ? isWeakVocab(afterState) : false;

    const recoveredWeak = wasWeak && !nowWeak;
    const enteredWeak = !wasWeak && nowWeak;
    const hitManualStreak =
      wasWeak &&
      nowWeak &&
      isCorrect &&
      Boolean(afterState?.manualWeakFlag) &&
      prevConsecutive < WEAK_VOCAB_RECOVERY_STREAK &&
      (afterState?.consecutiveCorrect ?? 0) >= WEAK_VOCAB_RECOVERY_STREAK;

    if (recoveredWeak) {
      setToast({
        type: 'recovered',
        wordId: word.id,
        baseForm: word.baseForm,
        message: `🎉 취약 단어 극복! "${word.baseForm}" 연속 ${WEAK_VOCAB_RECOVERY_STREAK}회 정답 달성!`
      });
    } else if (hitManualStreak) {
      setToast({
        type: 'manual-streak',
        wordId: word.id,
        baseForm: word.baseForm,
        message: `🎉 "${word.baseForm}" 연속 ${WEAK_VOCAB_RECOVERY_STREAK}회 정답! 직접 표시한 ⚠️ 체크도 해제할 수 있어요.`
      });
    } else if (enteredWeak) {
      setToast({
        type: 'weak-added',
        wordId: word.id,
        baseForm: word.baseForm,
        message: `🔥 "${word.baseForm}" 단어가 자주 틀리는 단어장에 자동 편입되었어요`
      });
    }

    setAttempts((prev) => [
      ...prev,
      {
        word,
        isCorrect,
        recoveredWeak,
        enteredWeak
      }
    ]);
  };

  const handleSelectMcqChoice = (idx: number) => {
    if (selectedChoiceIdx !== null || !currentWord) return;
    setSelectedChoiceIdx(idx);
    const choice = currentChoices[idx];
    evaluateAndRecord(currentWord, Boolean(choice?.isCorrect));
  };

  const advanceToNext = () => {
    if (currentIndex + 1 >= questions.length) {
      setPhase('summary');
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedChoiceIdx(null);
    setIsCardRevealed(false);
  };

  const handleFlashcardJudge = (isCorrect: boolean) => {
    if (!currentWord) return;
    evaluateAndRecord(currentWord, isCorrect);
    advanceToNext();
  };

  const canStartSelectedSource =
    (selectedSource === 'my-vocab' && myVocabItems.length > 0) ||
    (selectedSource === 'weak-vocab' && weakVocabItems.length > 0) ||
    (selectedSource === 'n3-random' && ALL_EXTRACTED_VOCAB.length > 0);

  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const wrongAttempts = attempts.filter((a) => !a.isCorrect);
  const recoveredAttempts = attempts.filter((a) => a.recoveredWeak);
  const newlyWeakAttempts = attempts.filter((a) => a.enteredWeak);
  const accuracy =
    attempts.length > 0 ? Math.round((correctCount / attempts.length) * 100) : 0;

  const currentSaved = currentWord ? vocabMap[currentWord.id] : undefined;
  const isCurrentInMyVocab = Boolean(currentSaved?.inMyVocab);
  const currentContextGrammar = currentWord?.sourceGrammarId
    ? getGrammarById(currentWord.sourceGrammarId)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vocab-quiz-title"
    >
      <div
        className="w-full max-w-md max-h-[93vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="vocab-quiz-title"
                className="text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                단어 암기 퀴즈
              </h2>
              {phase === 'playing' && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {currentIndex + 1} / {questions.length}문항 진행 중
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {phase === 'playing' && (
              <button
                type="button"
                onClick={() => setShowReadingHint((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  showReadingHint
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                    : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
                title="히라가나 읽기 표시 전환"
              >
                {showReadingHint ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>읽기</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Toast Banner */}
        {toast && (
          <div
            className={`mx-4 mt-3 px-3.5 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 shadow-sm ${
              toast.type === 'recovered' || toast.type === 'manual-streak'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{toast.message}</span>
            {toast.type === 'manual-streak' && (
              <button
                type="button"
                onClick={() => {
                  updateVocabItem(toast.wordId, { manualWeakFlag: false });
                  setToast({
                    type: 'recovered',
                    wordId: toast.wordId,
                    baseForm: toast.baseForm,
                    message: `🎉 취약 단어 완전 극복! "${toast.baseForm}"`
                  });
                }}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition"
              >
                ⚠️ 해제
              </button>
            )}
          </div>
        )}

        {/* SETUP PHASE */}
        {phase === 'setup' && (
          <div className="overflow-y-auto px-5 py-5 space-y-5">
            {/* Target Selection */}
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">
                1. 출제 대상 선택
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedSource('my-vocab')}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition ${
                    selectedSource === 'my-vocab'
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-400/50'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Star className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        내 단어장 전체
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        예문에서 담았거나 직접 추가한 단어 전체 복습
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {myVocabItems.length}개
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSource('weak-vocab')}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition ${
                    selectedSource === 'weak-vocab'
                      ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-400 dark:border-rose-500 ring-1 ring-rose-400/50'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        자주 틀리는 단어 집중
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        연속 {WEAK_VOCAB_RECOVERY_STREAK}회 정답 달성으로 취약 단어 극복 도전!
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 shrink-0">
                    {weakVocabItems.length}개
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSource('n3-random')}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition ${
                    selectedSource === 'n3-random'
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-500 ring-1 ring-emerald-400/50'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        N3 예문 어휘 랜덤 {RANDOM_QUIZ_COUNT}문항
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        150개 문법 필수 어휘 풀에서 즉석 실력 점검
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 shrink-0">
                    {Math.min(RANDOM_QUIZ_COUNT, ALL_EXTRACTED_VOCAB.length)}문항
                  </span>
                </button>
              </div>
            </div>

            {/* Mode Selection */}
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">
                2. 퀴즈 유형 선택 (풀이 중에도 전환 가능)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setQuizMode('mcq')}
                  className={`p-3.5 rounded-2xl border text-left transition ${
                    quizMode === 'mcq'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <ListChecks className="w-5 h-5 mb-1.5" />
                  <p className="text-sm font-bold">4지선다 퀴즈</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      quizMode === 'mcq'
                        ? 'text-indigo-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    한국어 뜻·품사 맞추기
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizMode('flashcard')}
                  className={`p-3.5 rounded-2xl border text-left transition ${
                    quizMode === 'flashcard'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Layers className="w-5 h-5 mb-1.5" />
                  <p className="text-sm font-bold">플래시카드</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      quizMode === 'flashcard'
                        ? 'text-indigo-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    뜻 가리고 알아요⭕ / 몰라요❌
                  </p>
                </button>
              </div>
            </div>

            {!canStartSelectedSource && (
              <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-800 dark:text-amber-200">
                선택한 단어장에 아직 등록된 단어가 없어요.{' '}
                <button
                  type="button"
                  onClick={() => setSelectedSource('n3-random')}
                  className="font-bold underline ml-1"
                >
                  N3 예문 어휘 랜덤 15문항
                </button>
                으로 바로 시작해 보세요!
              </div>
            )}

            <button
              type="button"
              disabled={!canStartSelectedSource}
              onClick={handleStartQuiz}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/20 transition"
            >
              퀴즈 시작하기
            </button>
          </div>
        )}

        {/* PLAYING PHASE */}
        {phase === 'playing' && currentWord && (
          <div className="overflow-y-auto px-5 py-4 space-y-4">
            {/* Progress Bar & Mode Switcher */}
            <div className="space-y-2.5">
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(((currentIndex + 1) / questions.length) * 100)}%`
                  }}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedChoiceIdx === null) {
                        setQuizMode('mcq');
                        setIsCardRevealed(false);
                      }
                    }}
                    disabled={selectedChoiceIdx !== null}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      quizMode === 'mcq'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 disabled:opacity-50'
                    }`}
                  >
                    4지선다
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedChoiceIdx === null) {
                        setQuizMode('flashcard');
                        setIsCardRevealed(false);
                      }
                    }}
                    disabled={selectedChoiceIdx !== null}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      quizMode === 'flashcard'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 disabled:opacity-50'
                    }`}
                  >
                    플래시카드
                  </button>
                </div>

                {currentSaved && isWeakVocab(currentSaved) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                    <Flame className="w-3 h-3" />
                    취약 극복 {Math.min(currentSaved.consecutiveCorrect, WEAK_VOCAB_RECOVERY_STREAK)}/
                    {WEAK_VOCAB_RECOVERY_STREAK}
                  </span>
                )}
              </div>
            </div>

            {/* Word Prompt Card */}
            <div className="relative rounded-3xl bg-gradient-to-br from-slate-50 to-indigo-50/40 dark:from-slate-800/90 dark:to-indigo-950/30 border border-slate-200/80 dark:border-slate-700/80 px-5 py-6 text-center">
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isCurrentInMyVocab) {
                      removeVocabFromMyList(currentWord.id);
                    } else {
                      saveWordToMyVocab(quizTargetToSaveInput(currentWord));
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                    isCurrentInMyVocab
                      ? 'bg-amber-100/90 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                      : 'bg-white/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isCurrentInMyVocab ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                  {isCurrentInMyVocab ? '내 단어장 저장됨' : '단어장 담기'}
                </button>

                <TtsButton text={currentWord.baseForm} size="sm" />
              </div>

              {/* Optional Furigana / Reading */}
              <div className="min-h-[22px] flex items-center justify-center">
                {(showReadingHint ||
                  selectedChoiceIdx !== null ||
                  (quizMode === 'flashcard' && isCardRevealed)) &&
                  currentWord.reading !== currentWord.baseForm && (
                    <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                      <FuriganaText text={currentWord.reading} />
                    </span>
                  )}
              </div>

              <div className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
                <FuriganaText text={currentWord.baseForm} />
              </div>
            </div>

            {/* MODE A: 4-Choice MCQ */}
            {quizMode === 'mcq' && (
              <div className="space-y-2.5">
                {currentChoices.map((choice, idx) => {
                  const isAnswered = selectedChoiceIdx !== null;
                  const isSelected = selectedChoiceIdx === idx;

                  let btnClass =
                    'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-600 text-slate-800 dark:text-slate-100';

                  if (isAnswered) {
                    if (choice.isCorrect) {
                      btnClass =
                        'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/40';
                    } else if (isSelected) {
                      btnClass =
                        'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-100 ring-1 ring-rose-500/40';
                    } else {
                      btnClass =
                        'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={`${choice.id}-${idx}`}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectMcqChoice(idx)}
                      className={`w-full flex items-center justify-between gap-2.5 px-4 py-3.5 rounded-2xl border text-left transition ${btnClass}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border shrink-0 ${getPosBadgeClass(
                            choice.pos
                          )}`}
                        >
                          {getShortPosLabel(choice.pos)}
                        </span>
                        <span className="text-sm font-semibold truncate">{choice.meaning}</span>
                      </div>

                      {isAnswered && choice.isCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {isAnswered && isSelected && !choice.isCorrect && (
                        <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}

                {/* MCQ Explanation Panel after selecting */}
                {selectedChoiceIdx !== null && (
                  <div className="pt-1 space-y-3">
                    {(currentWord.kanjiNote || currentWord.exampleSentence) && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 space-y-2 text-xs">
                        {currentWord.kanjiNote && (
                          <p className="text-slate-700 dark:text-slate-300">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">
                              한자·메모
                            </span>
                            {currentWord.kanjiNote}
                          </p>
                        )}
                        {currentWord.exampleSentence && (
                          <div className="pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-jp text-slate-900 dark:text-slate-100 leading-relaxed">
                                <FuriganaText
                                  text={currentWord.exampleSentence}
                                  enableWordClick={true}
                                  contextGrammar={currentContextGrammar}
                                  exampleTranslation={currentWord.exampleTranslation}
                                />
                              </p>
                              <TtsButton text={currentWord.exampleSentence} size="sm" />
                            </div>
                            {currentWord.exampleTranslation && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                {currentWord.exampleTranslation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={advanceToNext}
                      className="w-full flex items-center justify-center gap-1.5 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition"
                    >
                      <span>
                        {currentIndex + 1 >= questions.length ? '결과 확인하기' : '다음 단어'}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MODE B: Flashcard Self-Evaluation */}
            {quizMode === 'flashcard' && (
              <div className="space-y-3">
                {!isCardRevealed ? (
                  <button
                    type="button"
                    onClick={() => setIsCardRevealed(true)}
                    className="w-full py-10 px-5 rounded-3xl border-2 border-dashed border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-50/80 dark:hover:bg-indigo-950/40 flex flex-col items-center justify-center gap-2 transition"
                  >
                    <Sparkles className="w-6 h-6 text-indigo-500" />
                    <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                      카드를 터치해 뜻과 품사 확인하기
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      머릿속으로 의미를 떠올린 뒤 눌러 보세요
                    </span>
                  </button>
                ) : (
                  <div className="p-4 rounded-3xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${getPosBadgeClass(
                          currentWord.pos
                        )}`}
                      >
                        {currentWord.pos}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        읽기: <FuriganaText text={currentWord.reading} />
                      </span>
                    </div>

                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {currentWord.meaning}
                    </p>

                    {currentWord.kanjiNote && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 rounded-xl">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">
                          한자·메모
                        </span>
                        {currentWord.kanjiNote}
                      </p>
                    )}

                    {currentWord.exampleSentence && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-jp text-slate-800 dark:text-slate-200 leading-relaxed">
                            <FuriganaText
                              text={currentWord.exampleSentence}
                              enableWordClick={true}
                              contextGrammar={currentContextGrammar}
                              exampleTranslation={currentWord.exampleTranslation}
                            />
                          </p>
                          <TtsButton text={currentWord.exampleSentence} size="sm" />
                        </div>
                        {currentWord.exampleTranslation && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {currentWord.exampleTranslation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleFlashcardJudge(false)}
                    className="py-3.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950/80 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <span>몰라요 ❌</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFlashcardJudge(true)}
                    className="py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition"
                  >
                    <span>알아요 ⭕</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUMMARY PHASE */}
        {phase === 'summary' && (
          <div className="overflow-y-auto px-5 py-5 space-y-4">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-5 text-center shadow-lg shadow-indigo-600/20">
              <Trophy className="w-9 h-9 mx-auto mb-2 text-amber-300" />
              <p className="text-xs font-semibold text-indigo-100">단어 퀴즈 완료</p>
              <p className="text-3xl font-extrabold mt-0.5">{accuracy}%</p>
              <p className="text-xs text-indigo-100 mt-1">
                총 {attempts.length}문항 중 <strong className="text-white">{correctCount}개</strong>{' '}
                정답 · <strong className="text-rose-200">{wrongAttempts.length}개</strong> 오답
              </p>
            </div>

            {/* Recovered Weak Words Highlight */}
            {recoveredAttempts.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70">
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200 mb-2">
                  🎉 취약 단어 극복 성공 ({recoveredAttempts.length}개)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recoveredAttempts.map((rec, i) => (
                    <span
                      key={`${rec.word.id}-${i}`}
                      className="px-2.5 py-1 rounded-full text-xs font-bold font-jp bg-white dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700"
                    >
                      {rec.word.baseForm} ({rec.word.meaning})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Newly Added Weak Words Highlight */}
            {newlyWeakAttempts.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70">
                <div className="flex items-center gap-1.5 mb-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                    🔥 자주 틀리는 단어장 자동 편입 ({newlyWeakAttempts.length}개)
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {newlyWeakAttempts.map((nw, i) => (
                    <span
                      key={`${nw.word.id}-${i}`}
                      className="px-2.5 py-1 rounded-full text-xs font-bold font-jp bg-white dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-700"
                    >
                      {nw.word.baseForm} ({nw.word.meaning})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Wrong Words List in Session */}
            {wrongAttempts.length > 0 && (
              <div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  이번 퀴즈에서 틀린 단어 ({wrongAttempts.length}개)
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {wrongAttempts.map((att, i) => {
                    const inMyList = Boolean(vocabMap[att.word.id]?.inMyVocab);
                    return (
                      <div
                        key={`${att.word.id}-${i}`}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold font-jp text-slate-900 dark:text-slate-100">
                              {att.word.baseForm}
                            </span>
                            <span className="text-xs font-jp text-slate-500 dark:text-slate-400">
                              ({att.word.reading})
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                            {att.word.meaning}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <TtsButton text={att.word.baseForm} size="sm" />
                          <button
                            type="button"
                            onClick={() => {
                              if (inMyList) {
                                removeVocabFromMyList(att.word.id);
                              } else {
                                saveWordToMyVocab(quizTargetToSaveInput(att.word));
                              }
                            }}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
                              inMyList
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {inMyList ? '⭐ 저장됨' : '⭐ 담기'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Summary Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {wrongAttempts.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    startQuizWithTargets(shuffleArray(wrongAttempts.map((a) => a.word)))
                  }
                  className="flex-1 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-md shadow-rose-600/20 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>틀린 단어만 재도전 ({wrongAttempts.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex-1 py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                다른 조건으로 풀기
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition"
              >
                완료
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default VocabQuizModal;
