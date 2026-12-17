import { VoicePlayer } from './VoicePlayer';
import React, { useEffect, useMemo } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Info,
  Layers,
  PenLine,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import { CATEGORY_MAP } from '../constants/categories';
import { SRS_STAGES } from '../constants/srsIntervals';
import { getGrammarById } from '../data';
import { formatRelativeReviewTime } from '../lib/srsEngine';
import { useAppStore } from '../store/useAppStore';
import { FuriganaText } from './FuriganaText';
import { TtsButton } from './TtsButton';

export function GrammarDetailModal() {
  const selectedGrammarId = useAppStore((s) => s.selectedGrammarId);
  const closeGrammarModal = useAppStore((s) => s.closeGrammarModal);
  const activeWordPopup = useAppStore((s) => s.activeWordPopup);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const startClozeSession = useAppStore((s) => s.startClozeSession);
  const openWordPopup = useAppStore((s) => s.openWordPopup);
  const srsMap = useAppStore((s) => s.srsMap);

  const grammar = useMemo(
    () => (selectedGrammarId ? getGrammarById(selectedGrammarId) : undefined),
    [selectedGrammarId]
  );

  useEffect(() => {
    if (!selectedGrammarId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activeWordPopup) {
        closeGrammarModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedGrammarId, activeWordPopup, closeGrammarModal]);

  if (!selectedGrammarId || !grammar) {
    return null;
  }

  const category = CATEGORY_MAP[grammar.categoryId];
  const isBookmarked = bookmarks.includes(grammar.id);

  // 문법에 속한 빈칸 문제들의 최고 SRS 단계 및 가장 빠른 복습 예정 시각 계산
  const questionProgressList = grammar.clozeQuestions
    .map((q) => srsMap[q.id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const highestStage =
    questionProgressList.length > 0
      ? Math.max(...questionProgressList.map((p) => p.stage))
      : null;

  const earliestNextReview =
    questionProgressList.length > 0
      ? Math.min(...questionProgressList.map((p) => p.nextReviewAt))
      : null;

  const stageMeta =
    highestStage !== null ? SRS_STAGES[highestStage] ?? SRS_STAGES[0] : null;

  const handlePracticeSingleGrammar = () => {
    const targetId = grammar.id;
    closeGrammarModal();
    startClozeSession({ mode: 'single-grammar', grammarId: targetId });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
      onClick={closeGrammarModal}
      role="dialog"
      aria-modal="true"
      aria-label={`${grammar.expression} 문법 상세`}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-slate-200/80 dark:border-slate-800 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-900 text-white dark:bg-indigo-500 dark:text-white">
              {grammar.level}
            </span>
            {category && (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${category.badgeClass}`}
              >
                {category.shortTitle}
              </span>
            )}
            {stageMeta ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                Stage {stageMeta.stage} · {stageMeta.shortLabel}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                미학습
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleBookmark(grammar.id)}
              aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
              title={isBookmarked ? '북마크 해제' : '북마크 추가'}
              className={`p-2 rounded-full transition ${
                isBookmarked
                  ? 'bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400'
                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star
                className={`w-5 h-5 ${
                  isBookmarked ? 'fill-amber-400 text-amber-400' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={closeGrammarModal}
              aria-label="닫기"
              className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="px-5 py-4 space-y-4 overflow-y-auto">
          {/* Expression & Meaning Hero */}
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white font-jp">
                <FuriganaText text={grammar.expression} />
              </h2>
              <TtsButton
                text={grammar.expression.replace(/^[〜~]/, '')}
                size="md"
              />
            </div>
            <p className="mt-1.5 text-lg font-bold text-indigo-600 dark:text-indigo-400">
              {grammar.meaning}
            </p>
            {earliestNextReview !== null && (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                다음 망각곡선 복습 예정:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {formatRelativeReviewTime(earliestNextReview)}
                </strong>
              </p>
            )}
          </div>

          {/* Connection Box */}
          <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 p-3.5 border border-indigo-100 dark:border-indigo-900/60">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>접속 형태</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed font-jp">
              {grammar.connection}
            </p>
          </div>

          {/* Nuance / Caution */}
          <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 p-3.5 border border-amber-200/60 dark:border-amber-900/50">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 mb-1.5">
              <Info className="w-3.5 h-3.5" />
              <span>핵심 뉘앙스 &amp; 주의점</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {grammar.nuance}
            </p>
          </div>

          {/* Similar Grammars Comparison Cards */}
          {grammar.similarGrammars && grammar.similarGrammars.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 px-0.5">
                <ArrowLeftRight className="w-3.5 h-3.5 text-rose-500" />
                <span>헷갈리기 쉬운 유사 문법 비교</span>
              </div>
              <div className="space-y-2">
                {grammar.similarGrammars.map((sim, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 font-jp">
                        <FuriganaText text={sim.expression} />
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium">
                        vs {grammar.expression}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {sim.difference}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Examples with Word Click & TTS */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                실전 회화 예문 ({grammar.clozeQuestions.length})
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-3 h-3" />
                단어 탭하여 뜻·한자 보기
              </span>
            </div>

            <div className="space-y-2.5">
              {grammar.clozeQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex-1 text-[16px] text-slate-900 dark:text-slate-100 leading-8">
                      <span className="inline-block mr-1.5 text-xs font-bold text-indigo-500 select-none">
                        {idx + 1}.
                      </span>
                      <FuriganaText
                        text={q.fullSentence}
                        enableWordClick={true}
                        contextGrammar={grammar}
                        exampleSentence={q.fullSentence}
                        exampleTranslation={q.translation}
                      />
                    </div>
                  </div>
                  <div className="mt-1.5 pl-4">
                    <VoicePlayer text={q.fullSentence} compact />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-4">
                    {q.translation}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Core Vocabulary Quick Chips */}
          {grammar.vocab && grammar.vocab.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 px-0.5 block">
                예문 핵심 어휘 원터치 사전
              </span>
              <div className="flex flex-wrap gap-1.5">
                {grammar.vocab.map((v, idx) => {
                  const firstExample = grammar.clozeQuestions[0];
                  return (
                    <button
                      key={`${v.baseForm}-${idx}`}
                      type="button"
                      onClick={() =>
                        openWordPopup({
                          surface: v.surface,
                          baseForm: v.baseForm,
                          reading: v.reading,
                          pos: v.pos,
                          meaning: v.meaning,
                          kanjiNote: v.kanjiNote,
                          exampleSentence: firstExample?.fullSentence,
                          exampleTranslation: firstExample?.translation,
                          sourceGrammarId: grammar.id
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 text-slate-800 dark:text-slate-200 transition active:scale-95"
                    >
                      <span className="font-bold font-jp">
                        <FuriganaText text={v.baseForm} />
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {v.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Sticky CTA */}
        <div className="px-5 pt-3 pb-5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={handlePracticeSingleGrammar}
            className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition"
          >
            <PenLine className="w-4 h-4" />
            <span>이 문법 빈칸 연습하기</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default GrammarDetailModal;
