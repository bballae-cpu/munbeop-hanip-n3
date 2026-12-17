import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Lightbulb,
  RotateCcw,
  Send
} from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { HOUR_MS } from '../../constants/srsIntervals';
import { checkClozeAnswer } from '../../lib/answerChecker';
import { speakJapanese, stopSpeaking } from '../../lib/tts';
import { useAppStore } from '../../store/useAppStore';
import { SrsProgress } from '../../types/grammar';
import { ClozeAnswerCard } from './ClozeAnswerCard';
import { ClozeResultView } from './ClozeResultView';
import {
  buildClozeSessionPlan,
  ClozeQueueItem,
  ClozeSessionPlan,
  ClozeSessionRecord
} from './clozeQueue';

interface FeedbackState {
  userInput: string;
  isCorrect: boolean;
  gaveUp: boolean;
  srsProgress: SrsProgress;
}

export function ClozePage() {
  const activeClozeSession = useAppStore((s) => s.activeClozeSession);
  const exitClozeSession = useAppStore((s) => s.exitClozeSession);
  const recordClozeAttempt = useAppStore((s) => s.recordClozeAttempt);
  const settings = useAppStore((s) => s.settings);
  const toggleFurigana = useAppStore((s) => s.toggleFurigana);
  const activeWordPopup = useAppStore((s) => s.activeWordPopup);
  const selectedGrammarId = useAppStore((s) => s.selectedGrammarId);

  const [sessionRound, setSessionRound] = useState(0);
  const [plan, setPlan] = useState<ClozeSessionPlan>(() => {
    const store = useAppStore.getState();
    return buildClozeSessionPlan(
      store.activeClozeSession,
      store.srsMap,
      store.wrongGrammarIds
    );
  });
  const [queue, setQueue] = useState<ClozeQueueItem[]>(() => plan.items);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [hint1Open, setHint1Open] = useState(false);
  const [hint2Open, setHint2Open] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [recordsByQuestionId, setRecordsByQuestionId] = useState<
    Record<string, ClozeSessionRecord>
  >({});

  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const sessionIdentity = `${activeClozeSession?.mode ?? 'none'}:${
    activeClozeSession?.categoryId ?? ''
  }:${activeClozeSession?.grammarId ?? ''}:${sessionRound}`;
  const prevIdentityRef = useRef(sessionIdentity);

  // 세션 설정이 바뀌거나 '다음 세트 학습하기'를 눌렀을 때만 큐를 새로 구성합니다.
  // (문항 풀이 중 srsMap 업데이트로 인해 진행 중인 큐가 리셋되는 현상 방지)
  useEffect(() => {
    if (prevIdentityRef.current === sessionIdentity) {
      return;
    }
    prevIdentityRef.current = sessionIdentity;

    stopSpeaking();
    const store = useAppStore.getState();
    const nextPlan = buildClozeSessionPlan(
      store.activeClozeSession,
      store.srsMap,
      store.wrongGrammarIds
    );
    setPlan(nextPlan);
    setQueue(nextPlan.items);
    setCurrentIndex(0);
    setUserInput('');
    setHint1Open(false);
    setHint2Open(false);
    setFeedback(null);
    setIsCompleted(false);
    setTotalSubmissions(0);
    setRecordsByQuestionId({});
  }, [sessionIdentity]);

  // 언마운트 시 진행 중인 TTS 정리
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const currentItem: ClozeQueueItem | undefined = queue[currentIndex];

  // 새 문항 진입 시 입력창 자동 포커스
  useEffect(() => {
    if (!feedback && !isCompleted && currentItem) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [currentIndex, feedback, isCompleted, currentItem]);

  const handleExit = useCallback(() => {
    stopSpeaking();
    exitClozeSession();
  }, [exitClozeSession]);

  const evaluateAttempt = useCallback(
    (submittedText: string, gaveUp: boolean) => {
      if (!currentItem || feedback) {
        return;
      }

      const { grammar, question, isRetry, retryRound } = currentItem;
      const isCorrect = !gaveUp && checkClozeAnswer(submittedText, question.acceptedAnswers);

      let updatedSrs: SrsProgress;

      if (!isRetry) {
        // 첫 시도: 스토어에 정오답 및 망각곡선 Stage 즉시 반영
        updatedSrs = recordClozeAttempt(question.id, grammar.id, isCorrect);
      } else {
        // 재도전 문항: 앞서 같은 세션에서 틀려 이미 Stage 0으로 기록되었으므로 중복 승급 방지
        const latestSrsMap = useAppStore.getState().srsMap;
        updatedSrs = latestSrsMap[question.id] ?? {
          questionId: question.id,
          grammarId: grammar.id,
          stage: 0,
          nextReviewAt: Date.now() + HOUR_MS,
          wrongCount: 1,
          correctCount: 0,
          lastReviewedAt: Date.now()
        };
      }

      // 당일 오답 재출제 규칙: 틀렸거나 '모르겠어요'를 누른 문항은 세션 큐 맨 뒤에 (재도전)으로 추가
      if (!isCorrect) {
        const nextRetryRound = retryRound + 1;
        setQueue((prev) => [
          ...prev,
          {
            key: `${question.id}-retry-${nextRetryRound}-${prev.length}`,
            grammar,
            question,
            isRetry: true,
            retryRound: nextRetryRound
          }
        ]);
      }

      setTotalSubmissions((prev) => prev + 1);
      setRecordsByQuestionId((prev) => {
        const existing = prev[question.id];
        if (!existing) {
          return {
            ...prev,
            [question.id]: {
              questionId: question.id,
              grammarId: grammar.id,
              expression: grammar.expression,
              meaning: grammar.meaning,
              firstTryCorrect: isCorrect,
              retryAttempts: 0,
              finalSrs: updatedSrs
            }
          };
        }
        return {
          ...prev,
          [question.id]: {
            ...existing,
            retryAttempts: existing.retryAttempts + 1,
            finalSrs: updatedSrs
          }
        };
      });

      setFeedback({
        userInput: submittedText,
        isCorrect,
        gaveUp,
        srsProgress: updatedSrs
      });

      if (settings.autoPlayTtsOnAnswer) {
        speakJapanese(question.ttsText, settings.ttsRate);
      }
    },
    [currentItem, feedback, recordClozeAttempt, settings.autoPlayTtsOnAnswer, settings.ttsRate]
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposingRef.current || feedback || userInput.trim().length === 0) {
      return;
    }
    evaluateAttempt(userInput, false);
  };

  const handleGiveUp = () => {
    if (feedback) {
      return;
    }
    evaluateAttempt(userInput, true);
  };

  const handleNextQuestion = useCallback(() => {
    stopSpeaking();
    const nextIdx = currentIndex + 1;
    if (nextIdx >= queue.length) {
      setFeedback(null);
      setIsCompleted(true);
      return;
    }
    setCurrentIndex(nextIdx);
    setUserInput('');
    setHint1Open(false);
    setHint2Open(false);
    setFeedback(null);
  }, [currentIndex, queue.length]);

  // 해설 카드 상태에서 Enter 키로 빠르게 다음 문항 이동 (단어/문법 모달이 열려 있지 않을 때만)
  useEffect(() => {
    if (!feedback || activeWordPopup || selectedGrammarId) {
      return;
    }
    let ready = false;
    const armTimer = window.setTimeout(() => {
      ready = true;
    }, 120);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!ready) return;
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        handleNextQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [feedback, activeWordPopup, selectedGrammarId, handleNextQuestion]);

  const handleContinueNextSet = () => {
    setSessionRound((r) => r + 1);
  };

  const initialCount = plan.items.length;
  const remainingSliceStart = feedback ? currentIndex + 1 : currentIndex;
  const remainingUniqueIds = new Set(
    queue.slice(remainingSliceStart).map((item) => item.question.id)
  );
  const solvedCount = isCompleted
    ? initialCount
    : Math.max(0, initialCount - remainingUniqueIds.size);
  const progressPercent =
    initialCount > 0 ? Math.min(100, Math.round((solvedCount / initialCount) * 100)) : 100;

  const pendingRetryCount = queue
    .slice(currentIndex + 1)
    .filter((item) => item.isRetry).length;

  const orderedSessionRecords: ClozeSessionRecord[] = plan.items
    .map((item) => recordsByQuestionId[item.question.id])
    .filter((rec): rec is ClozeSessionRecord => Boolean(rec));

  return (
    <div className="w-full max-w-md mx-auto min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 상단 고정 세션 컨트롤 헤더 (나가기 · 진행률 · 후리가나 토글) */}
      <header className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 pt-3 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleExit}
            aria-label="세션 나가기"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 -ml-1 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>나가기</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full truncate ${plan.badgeClass}`}
            >
              {plan.badgeText}
            </span>
            {initialCount > 0 && !isCompleted && (
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {solvedCount} / {initialCount}
              </span>
            )}
            {pendingRetryCount > 0 && !isCompleted && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300">
                <RotateCcw className="w-3 h-3" />
                재도전 {pendingRetryCount}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleFurigana}
            aria-pressed={settings.showFurigana}
            title={settings.showFurigana ? '후리가나 끄기' : '후리가나 켜기'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition select-none ${
              settings.showFurigana
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="font-jp text-sm leading-none">あ</span>
            <span>{settings.showFurigana ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* 세션 진행바 */}
        {initialCount > 0 && (
          <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </header>

      {/* 본문 영역 */}
      <main className="flex-1 px-4 py-4">
        {/* 1) 빈 큐 상태 (복습 대기 0건, 오답노트 0건 등) */}
        {initialCount === 0 ? (
          <div className="mt-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 text-center shadow-sm space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {plan.emptyTitle}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {plan.emptyDescription}
              </p>
            </div>
            <button
              type="button"
              onClick={handleExit}
              className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-500/20 transition"
            >
              학습 홈으로 돌아가기
            </button>
          </div>
        ) : isCompleted ? (
          /* 2) 세션 완료 결과 화면 (오답 재도전까지 전원 정답 통과 후 진입) */
          <ClozeResultView
            mode={plan.mode}
            title={plan.title}
            badgeText={plan.badgeText}
            badgeClass={plan.badgeClass}
            records={orderedSessionRecords}
            totalSubmissions={totalSubmissions}
            onContinueNextSet={handleContinueNextSet}
            onExit={handleExit}
          />
        ) : currentItem ? (
          /* 3) 문제 풀이 & 해설 화면 */
          <div className="space-y-4">
            {/* 세션 서브타이틀 & 재도전 플래그 */}
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {plan.title} · {plan.subtitle}
              </p>
              {currentItem.isRetry && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 shrink-0 animate-pulse">
                  <RotateCcw className="w-3 h-3" />
                  오답 재도전 ({currentItem.retryRound}차)
                </span>
              )}
            </div>

            {!feedback ? (
              /* === 문제 풀이 카드 === */
              <>
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                  {/* 한국어 의미 먼저 제시 (말해보카식 능동 인출) */}
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-4 py-3">
                    <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
                      한국어 의미
                    </span>
                    <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                      {currentItem.question.translation}
                    </p>
                  </div>

                  {/* 빈칸 포함 일본어 예문 (단어 클릭 사전 연동!) */}
                  <div className="py-2 px-1">
                    <div className="text-[22px] sm:text-2xl font-medium text-slate-900 dark:text-slate-50 leading-[2.35] tracking-wide">
                      <FuriganaText
                        text={currentItem.question.sentenceWithBlank}
                        enableWordClick={true}
                        contextGrammar={currentItem.grammar}
                        exampleSentence={currentItem.question.fullSentence}
                        exampleTranslation={currentItem.question.translation}
                      />
                    </div>
                  </div>

                  {/* 단어 클릭 사전 안내 캡션 */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      💡 예문 속 단어를 누르면 뜻·품사·한자를 보고 단어장에 담을 수 있어요
                    </p>
                  </div>
                </div>

                {/* 일본어 키보드 최적화 직접 입력 폼 */}
                <form onSubmit={handleFormSubmit} className="space-y-3">
                  <div className="relative">
                    <input
                      ref={inputRef}
                      type="text"
                      lang="ja"
                      inputMode="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      onCompositionStart={() => {
                        isComposingRef.current = true;
                      }}
                      onCompositionEnd={() => {
                        isComposingRef.current = false;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.nativeEvent.isComposing || isComposingRef.current)) {
                          e.stopPropagation();
                        }
                      }}
                      placeholder="빈칸에 들어갈 일본어 표현 입력 (히라가나/한자)"
                      className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 bg-white dark:bg-slate-900 px-4 py-3.5 pr-14 font-jp text-lg font-bold text-slate-900 dark:text-white placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none shadow-sm transition"
                    />
                    <button
                      type="submit"
                      disabled={userInput.trim().length === 0}
                      aria-label="정답 제출"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-600 transition"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 2단계 힌트 시스템 */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setHint1Open(true)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition ${
                        hint1Open
                          ? 'bg-amber-50/90 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700/80'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                        <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                        <span>{hint1Open ? '1차 접속 힌트' : '1차 힌트 보기'}</span>
                      </div>
                      {hint1Open ? (
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1 font-jp leading-snug">
                          {currentItem.question.connectionHint}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                          접속 형태 확인
                        </p>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setHint2Open(true)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition ${
                        hint2Open
                          ? 'bg-indigo-50/90 border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-700/80'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        <span>{hint2Open ? '2차 글자 힌트' : '2차 힌트 보기'}</span>
                      </div>
                      {hint2Open ? (
                        <p className="text-sm font-bold text-indigo-900 dark:text-indigo-100 mt-1 font-jp tracking-wider">
                          <FuriganaText text={currentItem.question.firstCharHint} />
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                          첫 글자 · 글자 수
                        </p>
                      )}
                    </button>
                  </div>

                  {/* 제출 & 모르겠어요 버튼 */}
                  <div className="pt-1 space-y-2">
                    <button
                      type="submit"
                      disabled={userInput.trim().length === 0}
                      className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-600 font-bold text-base shadow-md shadow-indigo-500/20 disabled:shadow-none transition"
                    >
                      정답 확인
                    </button>

                    <button
                      type="button"
                      onClick={handleGiveUp}
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/70 dark:text-slate-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/30 flex items-center justify-center gap-1.5 transition"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>모르겠어요 (정답 보기 · 잠시 후 재도전)</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              /* === 정답/오답 해설 카드 === */
              <ClozeAnswerCard
                grammar={currentItem.grammar}
                question={currentItem.question}
                userInput={feedback.userInput}
                isCorrect={feedback.isCorrect}
                gaveUp={feedback.gaveUp}
                isRetry={currentItem.isRetry}
                srsProgress={feedback.srsProgress}
                isLastItemAfterThis={feedback.isCorrect && currentIndex + 1 >= queue.length}
                isWrongNoteMode={plan.mode === 'wrong-note'}
                onNext={handleNextQuestion}
              />
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default ClozePage;
