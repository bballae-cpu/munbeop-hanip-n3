import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Pencil,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import { getGrammarById, makeVocabId } from '../data';
import { isWeakVocab } from '../lib/srsEngine';
import { useAppStore } from '../store/useAppStore';
import { VocabSaveInput } from '../types/contracts';
import { PartOfSpeech } from '../types/grammar';
import { FuriganaText } from './FuriganaText';
import { TtsButton } from './TtsButton';
import { VoicePlayer } from './VoicePlayer';

const POS_BADGE_MAP: Record<PartOfSpeech, string> = {
  명사: 'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
  '5단동사(1류)':
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
  '1단동사(2류)':
    'bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/60',
  '불규칙동사(3류)':
    'bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200/70 dark:border-purple-800/60',
  い형용사:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
  な형용사:
    'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
  부사: 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
  연체사:
    'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/80 dark:text-cyan-300 border-cyan-200/70 dark:border-cyan-800/60',
  접속사:
    'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
  감동사:
    'bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300 border-pink-200/70 dark:border-pink-800/60',
  표현: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/80 dark:text-fuchsia-300 border-fuchsia-200/70 dark:border-fuchsia-800/60'
};

export function WordDetailSheet() {
  const activeWordPopup = useAppStore((s) => s.activeWordPopup);
  const closeWordPopup = useAppStore((s) => s.closeWordPopup);
  const vocabMap = useAppStore((s) => s.vocabMap);
  const saveWordToMyVocab = useAppStore((s) => s.saveWordToMyVocab);
  const removeVocabFromMyList = useAppStore((s) => s.removeVocabFromMyList);
  const updateVocabItem = useAppStore((s) => s.updateVocabItem);
  const toggleVocabWeakFlag = useAppStore((s) => s.toggleVocabWeakFlag);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);

  const [isEditingMeaning, setIsEditingMeaning] = useState(false);
  const [meaningDraft, setMeaningDraft] = useState('');
  const [localEditedMeaning, setLocalEditedMeaning] = useState<string | null>(null);

  const vocabId = useMemo(() => {
    if (!activeWordPopup) return '';
    return makeVocabId(activeWordPopup.baseForm, activeWordPopup.reading);
  }, [activeWordPopup]);

  const savedItem = useMemo(() => {
    if (!activeWordPopup) return undefined;
    if (vocabMap[vocabId]) return vocabMap[vocabId];
    return Object.values(vocabMap).find(
      (item) =>
        item.baseForm === activeWordPopup.baseForm &&
        item.reading === activeWordPopup.reading
    );
  }, [activeWordPopup, vocabId, vocabMap]);

  const effectiveMeaning =
    savedItem?.meaning ?? localEditedMeaning ?? activeWordPopup?.meaning ?? '';
  const effectiveKanjiNote = savedItem?.kanjiNote ?? activeWordPopup?.kanjiNote;
  const effectivePos = savedItem?.pos ?? activeWordPopup?.pos ?? '명사';
  const effectiveExampleSentence =
    activeWordPopup?.exampleSentence ?? savedItem?.exampleSentence;
  const effectiveExampleTranslation =
    activeWordPopup?.exampleTranslation ?? savedItem?.exampleTranslation;
  const effectiveSourceGrammarId =
    activeWordPopup?.sourceGrammarId ?? savedItem?.sourceGrammarId;

  useEffect(() => {
    setIsEditingMeaning(false);
    setLocalEditedMeaning(null);
    setMeaningDraft(savedItem?.meaning ?? activeWordPopup?.meaning ?? '');
  }, [
    activeWordPopup?.baseForm,
    activeWordPopup?.reading,
    activeWordPopup?.surface
  ]);

  useEffect(() => {
    if (!activeWordPopup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditingMeaning) {
          setIsEditingMeaning(false);
        } else {
          closeWordPopup();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeWordPopup, isEditingMeaning, closeWordPopup]);

  if (!activeWordPopup) {
    return null;
  }

  const targetId = savedItem?.id ?? vocabId;
  const isInMyVocab = Boolean(savedItem?.inMyVocab);
  const isManualWeak = Boolean(savedItem?.manualWeakFlag);
  const isAutoOrManualWeak = Boolean(savedItem && isWeakVocab(savedItem));
  const sourceGrammar = effectiveSourceGrammarId
    ? getGrammarById(effectiveSourceGrammarId)
    : undefined;

  const buildSaveInput = (overrideMeaning?: string): VocabSaveInput => ({
    id: targetId,
    baseForm: activeWordPopup.baseForm,
    reading: activeWordPopup.reading,
    pos: effectivePos,
    meaning: overrideMeaning ?? effectiveMeaning,
    kanjiNote: effectiveKanjiNote,
    exampleSentence: effectiveExampleSentence,
    exampleTranslation: effectiveExampleTranslation,
    sourceGrammarId: effectiveSourceGrammarId
  });

  const handleStartEditMeaning = () => {
    setMeaningDraft(effectiveMeaning);
    setIsEditingMeaning(true);
  };

  const handleSaveMeaning = () => {
    const trimmed = meaningDraft.trim();
    if (!trimmed) return;
    setLocalEditedMeaning(trimmed);

    if (savedItem) {
      updateVocabItem(savedItem.id, { meaning: trimmed });
    } else {
      // 아직 스토어에 없는 단어의 뜻을 수정한 경우 내 단어장에 함께 저장하여 영구 보존
      saveWordToMyVocab(buildSaveInput(trimmed));
    }
    setIsEditingMeaning(false);
  };

  const handleToggleMyVocab = () => {
    if (isInMyVocab && savedItem) {
      removeVocabFromMyList(savedItem.id);
    } else {
      saveWordToMyVocab(buildSaveInput());
    }
  };

  const handleToggleWeakFlag = () => {
    toggleVocabWeakFlag(targetId, buildSaveInput());
  };

  const kanjiParts = effectiveKanjiNote
    ? effectiveKanjiNote
        .split(/[·・,，/]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const showSurfaceBadge =
    Boolean(activeWordPopup.surface) &&
    activeWordPopup.surface.trim() !== activeWordPopup.baseForm.trim();

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] animate-fadeIn"
      onClick={closeWordPopup}
      role="dialog"
      aria-modal="true"
      aria-label="단어 상세 정보"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-slate-200/80 dark:border-slate-800 max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Indicator */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2 pb-4 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  POS_BADGE_MAP[effectivePos] ?? POS_BADGE_MAP['명사']
                }`}
              >
                {effectivePos}
              </span>
              {showSurfaceBadge && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  문장 속 형태: <strong className="ml-1 font-jp">{activeWordPopup.surface}</strong>
                </span>
              )}
              {isAutoOrManualWeak && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3" />
                  자주 틀리는 단어
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={closeWordPopup}
              aria-label="닫기"
              className="p-1.5 -mr-1 -mt-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              {activeWordPopup.reading &&
                activeWordPopup.reading !== activeWordPopup.baseForm && (
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 font-jp mb-0.5">
                    {activeWordPopup.reading}
                  </p>
                )}
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white font-jp">
                  {activeWordPopup.baseForm}
                </h3>
                {activeWordPopup.reading && (
                  <span className="text-sm text-slate-500 dark:text-slate-400 font-jp">
                    [{activeWordPopup.reading}]
                  </span>
                )}
              </div>
            </div>

            <TtsButton
              text={activeWordPopup.baseForm}
              size="lg"
              label="발음"
            />
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 py-4 space-y-4 overflow-y-auto">
          {/* Korean Meaning with Inline Edit */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                한국어 뜻
              </span>
              {!isEditingMeaning && (
                <button
                  type="button"
                  onClick={handleStartEditMeaning}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Pencil className="w-3 h-3" />
                  뜻 직접 수정
                </button>
              )}
            </div>

            {isEditingMeaning ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={meaningDraft}
                  onChange={(e) => setMeaningDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveMeaning();
                    } else if (e.key === 'Escape') {
                      setIsEditingMeaning(false);
                    }
                  }}
                  placeholder="나만의 한국어 뜻이나 메모를 입력하세요"
                  autoFocus
                  className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-indigo-400 dark:border-indigo-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingMeaning(false)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveMeaning}
                    disabled={!meaningDraft.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    저장
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {effectiveMeaning}
              </p>
            )}
          </div>

          {/* Kanji Breakdown Card */}
          {effectiveKanjiNote && (
            <div className="rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5 border border-indigo-100 dark:border-indigo-900/50">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>구성 한자 훈·음</span>
              </div>
              {kanjiParts.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {kanjiParts.map((part, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-indigo-200/70 dark:border-indigo-800/60 shadow-2xs"
                    >
                      {part}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {effectiveKanjiNote}
                </p>
              )}
            </div>
          )}

          {/* Source Example Sentence */}
          {effectiveExampleSentence && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 p-3.5 border border-slate-200/70 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  출처 예문
                </span>
                <div className="flex items-center gap-1.5">
                  {sourceGrammar && (
                    <button
                      type="button"
                      onClick={() => {
                        closeWordPopup();
                        openGrammarModal(sourceGrammar.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 hover:bg-indigo-200/70 transition"
                    >
                      <BookOpen className="w-3 h-3" />
                      {sourceGrammar.expression}
                    </button>
                  )}
                </div>
              </div>

              <VoicePlayer
                text={effectiveExampleSentence}
                wordSurface={activeWordPopup.baseForm}
                wordReading={activeWordPopup.reading}
              />

              <div className="text-[15px] text-slate-900 dark:text-slate-100 leading-7">
                <FuriganaText text={effectiveExampleSentence} />
              </div>

              {effectiveExampleTranslation && (
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {effectiveExampleTranslation}
                </p>
              )}
            </div>
          )}

          {/* Quiz Accuracy Stats if previously tested */}
          {savedItem && (savedItem.correctCount > 0 || savedItem.wrongCount > 0) && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400">
              <span>단어 테스트 기록</span>
              <span className="font-semibold">
                정답 {savedItem.correctCount}회 · 오답 {savedItem.wrongCount}회
                {savedItem.consecutiveCorrect > 0 && ` (연속 ${savedItem.consecutiveCorrect}회 정답)`}
              </span>
            </div>
          )}
        </div>

        {/* Bottom 2 Action Buttons */}
        <div className="px-5 pt-3 pb-5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleToggleMyVocab}
              className={`flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl text-xs font-bold transition active:scale-[0.98] ${
                isInMyVocab
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/80 dark:text-indigo-300 dark:hover:bg-indigo-900/70 border border-indigo-200/70 dark:border-indigo-800/70'
              }`}
            >
              <Star
                className={`w-4 h-4 shrink-0 ${
                  isInMyVocab ? 'fill-amber-300 text-amber-300' : ''
                }`}
              />
              <span>{isInMyVocab ? '내 단어장에 저장됨' : '내 단어장에 저장'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleWeakFlag}
              className={`flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl text-xs font-bold transition active:scale-[0.98] ${
                isManualWeak
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25 hover:bg-amber-600'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{isManualWeak ? '헷갈리는 단어 해제' : '헷갈리는 단어 체크'}</span>
            </button>
          </div>

          {isManualWeak && (
            <p className="text-[11px] text-center text-amber-700 dark:text-amber-400 font-medium">
              &lsquo;자주 틀리는 단어장&rsquo; 탭에 즉시 연동되어 집중 복습할 수 있어요!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default WordDetailSheet;
