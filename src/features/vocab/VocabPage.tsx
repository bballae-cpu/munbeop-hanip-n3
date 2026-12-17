import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Flame,
  Info,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X
} from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { TtsButton } from '../../components/TtsButton';
import {
  WEAK_VOCAB_ERROR_RATE_THRESHOLD,
  WEAK_VOCAB_MIN_WRONG_COUNT,
  WEAK_VOCAB_RECOVERY_STREAK
} from '../../constants/srsIntervals';
import {
  ALL_EXTRACTED_VOCAB,
  ExtractedExampleVocab,
  getGrammarById,
  makeVocabId
} from '../../data';
import { getVocabErrorRate, isWeakVocab } from '../../lib/srsEngine';
import { useAppStore } from '../../store/useAppStore';
import { SavedVocabItem } from '../../types/grammar';
import { VocabFormModal } from './VocabFormModal';
import { VocabQuizModal } from './VocabQuizModal';
import {
  getPosBadgeClass,
  matchesPosFilter,
  MyVocabSortKey,
  POS_FILTER_CHIPS,
  PosFilterKey,
  VocabQuizSource,
  VocabSubTab
} from './vocabUtils';

const EXPLORE_PAGE_SIZE = 40;

export function VocabPage() {
  const vocabMap = useAppStore((s) => s.vocabMap);
  const saveWordToMyVocab = useAppStore((s) => s.saveWordToMyVocab);
  const removeVocabFromMyList = useAppStore((s) => s.removeVocabFromMyList);
  const deleteVocabCompletely = useAppStore((s) => s.deleteVocabCompletely);
  const toggleVocabWeakFlag = useAppStore((s) => s.toggleVocabWeakFlag);
  const openWordPopup = useAppStore((s) => s.openWordPopup);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);

  const [subTab, setSubTab] = useState<VocabSubTab>('my-vocab');

  // Filter & search states for Tab 1 (내 단어장)
  const [mySearch, setMySearch] = useState('');
  const [myPosFilter, setMyPosFilter] = useState<PosFilterKey>('all');
  const [mySort, setMySort] = useState<MyVocabSortKey>('latest');

  // Filter & search states for Tab 3 (N3 예문 어휘 탐색)
  const [exploreSearch, setExploreSearch] = useState('');
  const [explorePosFilter, setExplorePosFilter] = useState<PosFilterKey>('all');
  const [onlyUnsaved, setOnlyUnsaved] = useState(false);
  const [exploreLimit, setExploreLimit] = useState(EXPLORE_PAGE_SIZE);

  // Expanded card state & delete confirm
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SavedVocabItem | null>(null);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [quizInitialSource, setQuizInitialSource] = useState<VocabQuizSource>('my-vocab');

  // Feedback banner
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const showBanner = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const allSavedItems = useMemo(() => Object.values(vocabMap), [vocabMap]);

  const myVocabList = useMemo(
    () => allSavedItems.filter((item) => item.inMyVocab),
    [allSavedItems]
  );

  const weakVocabList = useMemo(() => {
    return allSavedItems
      .filter((item) => isWeakVocab(item))
      .sort((a, b) => {
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return (b.lastReviewedAt ?? b.createdAt) - (a.lastReviewedAt ?? a.createdAt);
      });
  }, [allSavedItems]);

  const filteredMyVocab = useMemo(() => {
    const q = mySearch.trim().toLowerCase();
    const filtered = myVocabList.filter((item) => {
      if (!matchesPosFilter(item.pos, myPosFilter)) return false;
      if (!q) return true;
      return (
        item.baseForm.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        (item.kanjiNote && item.kanjiNote.toLowerCase().includes(q))
      );
    });

    filtered.sort((a, b) => {
      if (mySort === 'most-wrong') {
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return getVocabErrorRate(b) - getVocabErrorRate(a);
      }
      if (mySort === 'alphabetical') {
        return a.reading.localeCompare(b.reading, 'ja');
      }
      return b.createdAt - a.createdAt;
    });

    return filtered;
  }, [myVocabList, mySearch, myPosFilter, mySort]);

  const filteredExploreVocab = useMemo(() => {
    const q = exploreSearch.trim().toLowerCase();
    return ALL_EXTRACTED_VOCAB.filter((item) => {
      if (onlyUnsaved && vocabMap[item.id]?.inMyVocab) return false;
      if (!matchesPosFilter(item.pos, explorePosFilter)) return false;
      if (!q) return true;
      return (
        item.baseForm.toLowerCase().includes(q) ||
        item.surface.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.sourceExpression.toLowerCase().includes(q) ||
        (item.kanjiNote && item.kanjiNote.toLowerCase().includes(q))
      );
    });
  }, [exploreSearch, explorePosFilter, onlyUnsaved, vocabMap]);

  const visibleExploreVocab = useMemo(
    () => filteredExploreVocab.slice(0, exploreLimit),
    [filteredExploreVocab, exploreLimit]
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: SavedVocabItem) => {
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const openQuizWithSource = (source: VocabQuizSource) => {
    setQuizInitialSource(source);
    setIsQuizOpen(true);
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
    setConfirmDeleteId(null);
  };

  const renderSavedWordCard = (item: SavedVocabItem, isWeakTabView: boolean) => {
    const isExpanded = expandedId === item.id;
    const weak = isWeakVocab(item);
    const errorRate = getVocabErrorRate(item);
    const streakClamped = Math.min(item.consecutiveCorrect, WEAK_VOCAB_RECOVERY_STREAK);
    const sourceGrammar = item.sourceGrammarId
      ? getGrammarById(item.sourceGrammarId)
      : undefined;

    return (
      <div
        key={item.id}
        className={`rounded-2xl border transition overflow-hidden ${
          isWeakTabView
            ? 'bg-white dark:bg-slate-900 border-rose-200/80 dark:border-rose-900/60 shadow-xs'
            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs'
        }`}
      >
        {/* Card Main Row */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleExpand(item.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleExpand(item.id);
            }
          }}
          className="p-4 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              {/* Top Badges */}
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${getPosBadgeClass(
                    item.pos
                  )}`}
                >
                  {item.pos}
                </span>

                {item.isCustom && (
                  <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                    직접 추가
                  </span>
                )}

                {!isWeakTabView && weak && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                    <Flame className="w-3 h-3" />
                    취약
                  </span>
                )}

                {isWeakTabView && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300">
                    누적 오답 {item.wrongCount}회 · 오답률 {errorRate}%
                  </span>
                )}

                {item.manualWeakFlag && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    ⚠️ 직접 체크
                  </span>
                )}
              </div>

              {/* Word & Reading */}
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  <FuriganaText text={item.baseForm} />
                </span>
                {item.reading && item.reading !== item.baseForm && (
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                    <FuriganaText text={item.reading} />
                  </span>
                )}
              </div>

              {/* Meaning */}
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-1">
                {item.meaning}
              </p>

              {/* Weak Tab Recovery Progress Gauge */}
              {isWeakTabView && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      극복 진행도: 연속 정답{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {streakClamped} / {WEAK_VOCAB_RECOVERY_STREAK}회
                      </strong>
                    </span>
                    {item.manualWeakFlag && streakClamped >= WEAK_VOCAB_RECOVERY_STREAK && (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        수동 ⚠️ 해제 시 졸업
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Array.from({ length: WEAK_VOCAB_RECOVERY_STREAK }).map((_, stepIdx) => {
                      const filled = stepIdx < streakClamped;
                      return (
                        <div
                          key={stepIdx}
                          className={`h-2 rounded-full transition-all ${
                            filled
                              ? 'bg-emerald-500 dark:bg-emerald-400'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Quick Actions */}
            <div className="flex items-center gap-1 shrink-0">
              <TtsButton text={item.baseForm} size="sm" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleVocabWeakFlag(item.id);
                }}
                title={
                  item.manualWeakFlag
                    ? '헷갈리는 단어 수동 표시 해제'
                    : '헷갈리는 단어(자주 틀리는 단어장)로 표시'
                }
                className={`p-1.5 rounded-full transition ${
                  item.manualWeakFlag
                    ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/80 dark:text-amber-400'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-500'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </button>
              <span className="p-1 text-slate-400">
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Expanded Detail Section */}
        {isExpanded && (
          <div className="px-4 pb-4 pt-3 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 space-y-3">
            {/* Kanji Note */}
            {item.kanjiNote && (
              <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300">
                <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">
                  한자·메모
                </span>
                {item.kanjiNote}
              </div>
            )}

            {/* Example Sentence */}
            {item.exampleSentence && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                    <FuriganaText
                      text={item.exampleSentence}
                      enableWordClick={true}
                      contextGrammar={sourceGrammar}
                      exampleTranslation={item.exampleTranslation}
                    />
                  </div>
                  <TtsButton text={item.exampleSentence} size="sm" />
                </div>
                {item.exampleTranslation && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.exampleTranslation}
                  </p>
                )}
              </div>
            )}

            {/* Quiz Stats & Linked Grammar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70 font-medium">
                  정답 <strong className="text-emerald-600 dark:text-emerald-400">{item.correctCount}</strong> · 오답{' '}
                  <strong className="text-rose-600 dark:text-rose-400">{item.wrongCount}</strong> · 연속{' '}
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {item.consecutiveCorrect}회
                  </strong>
                </span>
              </div>

              {sourceGrammar && (
                <button
                  type="button"
                  onClick={() => openGrammarModal(sourceGrammar.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition"
                >
                  <span>문법: {sourceGrammar.expression}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {!item.inMyVocab && (
                  <button
                    type="button"
                    onClick={() => {
                      saveWordToMyVocab({
                        id: item.id,
                        baseForm: item.baseForm,
                        reading: item.reading,
                        pos: item.pos,
                        meaning: item.meaning,
                        kanjiNote: item.kanjiNote,
                        exampleSentence: item.exampleSentence,
                        exampleTranslation: item.exampleTranslation,
                        sourceGrammarId: item.sourceGrammarId,
                        isCustom: item.isCustom
                      });
                      showBanner(`⭐ "${item.baseForm}" 단어를 내 단어장에 담았어요`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-200/80 transition"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    내 단어장 담기
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleVocabWeakFlag(item.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    item.manualWeakFlag
                      ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {item.manualWeakFlag ? '취약 수동 해제' : '취약 표시'}
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  수정
                </button>
              </div>

              {/* Delete / Remove Controls */}
              {confirmDeleteId === item.id ? (
                <div className="flex items-center gap-1.5">
                  {item.inMyVocab && !item.isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        removeVocabFromMyList(item.id);
                        setConfirmDeleteId(null);
                        showBanner(`"${item.baseForm}" 단어를 내 단어장에서 제외했어요`);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                    >
                      단어장만 제외
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      deleteVocabCompletely(item.id);
                      setConfirmDeleteId(null);
                      setExpandedId(null);
                      showBanner(`"${item.baseForm}" 단어를 완전히 삭제했어요`);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition"
                  >
                    완전 삭제
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1.5 text-xs text-slate-500"
                  >
                    취소
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-semibold transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  삭제
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderExploreWordCard = (item: ExtractedExampleVocab) => {
    const id = item.id || makeVocabId(item.baseForm, item.reading);
    const saved = vocabMap[id];
    const inMyList = Boolean(saved?.inMyVocab);
    const isWeak = Boolean(saved && isWeakVocab(saved));
    const isExpanded = expandedId === `explore-${id}`;
    const sourceGrammar = getGrammarById(item.sourceGrammarId);

    const savePayload = {
      id,
      baseForm: item.baseForm,
      reading: item.reading,
      pos: item.pos,
      meaning: item.meaning,
      kanjiNote: item.kanjiNote,
      exampleSentence: item.exampleSentence,
      exampleTranslation: item.exampleTranslation,
      sourceGrammarId: item.sourceGrammarId,
      isCustom: false
    };

    return (
      <div
        key={id}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() =>
            setExpandedId((prev) => (prev === `explore-${id}` ? null : `explore-${id}`))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedId((prev) => (prev === `explore-${id}` ? null : `explore-${id}`));
            }
          }}
          className="p-4 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${getPosBadgeClass(
                    item.pos
                  )}`}
                >
                  {item.pos}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openGrammarModal(item.sourceGrammarId);
                  }}
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                >
                  {item.sourceExpression}
                </button>
                {isWeak && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                    <Flame className="w-3 h-3" />
                    취약
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  <FuriganaText text={item.baseForm} />
                </span>
                {item.reading !== item.baseForm && (
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                    <FuriganaText text={item.reading} />
                  </span>
                )}
                {item.surface && item.surface !== item.baseForm && (
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    (예문: <FuriganaText text={item.surface} />)
                  </span>
                )}
              </div>

              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                {item.meaning}
              </p>

              {item.kanjiNote && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {item.kanjiNote}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <TtsButton text={item.baseForm} size="sm" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (inMyList) {
                    removeVocabFromMyList(id);
                    showBanner(`"${item.baseForm}" 단어를 내 단어장에서 제외했어요`);
                  } else {
                    saveWordToMyVocab(savePayload);
                    showBanner(`⭐ "${item.baseForm}" 단어를 내 단어장에 담았어요!`);
                  }
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  inMyList
                    ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    inMyList ? 'fill-amber-500 text-amber-500' : ''
                  }`}
                />
                <span>{inMyList ? '저장됨' : '담기'}</span>
              </button>
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 pb-4 pt-3 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            {item.exampleSentence && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                    <FuriganaText
                      text={item.exampleSentence}
                      enableWordClick={true}
                      contextGrammar={sourceGrammar}
                      exampleTranslation={item.exampleTranslation}
                    />
                  </div>
                  <TtsButton text={item.exampleSentence} size="sm" />
                </div>
                {item.exampleTranslation && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.exampleTranslation}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => toggleVocabWeakFlag(id, savePayload)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  saved?.manualWeakFlag
                    ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {saved?.manualWeakFlag ? '헷갈리는 단어 해제' : '헷갈리는 단어로 체크'}
              </button>

              <button
                type="button"
                onClick={() =>
                  openWordPopup({
                    surface: item.surface,
                    baseForm: item.baseForm,
                    reading: item.reading,
                    pos: item.pos,
                    meaning: item.meaning,
                    kanjiNote: item.kanjiNote,
                    exampleSentence: item.exampleSentence,
                    exampleTranslation: item.exampleTranslation,
                    sourceGrammarId: item.sourceGrammarId
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
              >
                <span>단어 상세 시트</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header Card */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            단어장 스튜디오
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            예문 속 모르는 단어 저장부터 자주 틀리는 단어 극복까지
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              openQuizWithSource(
                subTab === 'weak-vocab' && weakVocabList.length > 0
                  ? 'weak-vocab'
                  : subTab === 'explore-n3' || myVocabList.length === 0
                  ? 'n3-random'
                  : 'my-vocab'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/70 transition"
          >
            <Brain className="w-3.5 h-3.5" />
            <span>단어 퀴즈</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm shadow-indigo-600/20 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>단어 직접 추가</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-600 text-white text-xs font-bold shadow-md flex items-center justify-between">
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-indigo-200 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setSubTab('my-vocab');
            setExpandedId(null);
          }}
          className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl text-xs font-bold transition ${
            subTab === 'my-vocab'
              ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="truncate">내 단어장 ⭐</span>
          <span className="text-[11px] font-semibold opacity-80 mt-0.5">
            {myVocabList.length}개
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('weak-vocab');
            setExpandedId(null);
          }}
          className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl text-xs font-bold transition ${
            subTab === 'weak-vocab'
              ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="truncate">자주 틀리는 🔥</span>
          <span
            className={`text-[11px] font-semibold mt-0.5 ${
              weakVocabList.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'opacity-80'
            }`}
          >
            {weakVocabList.length}개
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('explore-n3');
            setExpandedId(null);
          }}
          className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl text-xs font-bold transition ${
            subTab === 'explore-n3'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="truncate">N3 어휘 탐색 📚</span>
          <span className="text-[11px] font-semibold opacity-80 mt-0.5">
            {ALL_EXTRACTED_VOCAB.length}개
          </span>
        </button>
      </div>

      {/* =========================================================
          TAB 1: 내 단어장 ⭐
      ========================================================= */}
      {subTab === 'my-vocab' && (
        <div className="space-y-3.5">
          {/* Search + Sort Bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={mySearch}
                onChange={(e) => setMySearch(e.target.value)}
                placeholder="한자, 읽기, 한국어 뜻 검색..."
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {mySearch && (
                <button
                  type="button"
                  onClick={() => setMySearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  aria-label="검색어 지우기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={mySort}
                onChange={(e) => setMySort(e.target.value as MyVocabSortKey)}
                aria-label="단어 정렬 기준"
                className="pl-7 pr-2.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="latest">최신순</option>
                <option value="most-wrong">오답 많은 순</option>
                <option value="alphabetical">히라가나순</option>
              </select>
            </div>
          </div>

          {/* POS Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {POS_FILTER_CHIPS.map((chip) => {
              const active = myPosFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setMyPosFilter(chip.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Quick Quiz Banner if user has words */}
          {myVocabList.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/40 dark:to-violet-950/30 border border-indigo-200/70 dark:border-indigo-800/60">
              <div>
                <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  저장한 단어 {myVocabList.length}개를 퀴즈로 점검해 볼까요?
                </p>
                <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                  4지선다 뜻 맞추기 & 플래시카드 모드 지원
                </p>
              </div>
              <button
                type="button"
                onClick={() => openQuizWithSource('my-vocab')}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition"
              >
                내 단어장 퀴즈
              </button>
            </div>
          )}

          {/* Word Cards or Empty State */}
          {myVocabList.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-500 flex items-center justify-center mx-auto">
                <Star className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  아직 내 단어장이 비어 있어요
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  문법 빈칸 학습 중 예문 속 단어를 터치해 저장하거나,
                  <br />
                  직접 단어를 추가해 나만의 단어장을 만들어 보세요!
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ 단어 직접 추가하기</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('explore-n3')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>N3 예문 어휘 둘러보기</span>
                </button>
              </div>
            </div>
          ) : filteredMyVocab.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              검색 조건에 맞는 단어가 없습니다.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredMyVocab.map((item) => renderSavedWordCard(item, false))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 2: 자주 틀리는 단어장 🔥
      ========================================================= */}
      {subTab === 'weak-vocab' && (
        <div className="space-y-3.5">
          {/* Transparent Auto-Classification Criteria Info Card */}
          <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-800/70 flex items-start gap-3">
            <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
              누적 {WEAK_VOCAB_MIN_WRONG_COUNT}회 이상 오답, 3회 이상 테스트 중 오답률{' '}
              {Math.round(WEAK_VOCAB_ERROR_RATE_THRESHOLD * 100)}% 이상, 또는 직접 ⚠️ 체크한
              단어가 자동 등록됩니다. 단어 퀴즈에서 연속 {WEAK_VOCAB_RECOVERY_STREAK}회 정답 시
              극복 완료됩니다!
            </p>
          </div>

          {/* Big Focus Quiz CTA Button */}
          {weakVocabList.length > 0 && (
            <button
              type="button"
              onClick={() => openQuizWithSource('weak-vocab')}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 active:scale-[0.99] text-white shadow-lg shadow-rose-600/20 flex items-center justify-between transition"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-extrabold">
                    🔥 자주 틀리는 단어 집중 복습 퀴즈
                  </p>
                  <p className="text-xs text-rose-100 mt-0.5">
                    취약 단어 {weakVocabList.length}개 모아 연속 {WEAK_VOCAB_RECOVERY_STREAK}회 정답으로 극복하기
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-white text-rose-600 text-xs font-extrabold shrink-0">
                시작
              </span>
            </button>
          )}

          {/* Weak Word Cards or Empty State */}
          {weakVocabList.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-500 flex items-center justify-center mx-auto">
                <Flame className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  현재 등록된 취약 단어가 없어요!
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  단어 암기 퀴즈에서 자주 틀리거나 단어 카드에서 ⚠️ 버튼을 누른 단어가
                  <br />
                  이곳에 자동으로 모여 집중 관리됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openQuizWithSource('n3-random')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>N3 예문 어휘 랜덤 퀴즈로 실력 점검하기</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {weakVocabList.map((item) => renderSavedWordCard(item, true))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 3: N3 예문 어휘 탐색 📚
      ========================================================= */}
      {subTab === 'explore-n3' && (
        <div className="space-y-3.5">
          {/* Top Random Test Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/15 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold">N3 핵심 문법 예문 어휘 풀</p>
              <p className="text-xs text-emerald-100 mt-0.5">
                150개 문법 예문의 필수 어휘 {ALL_EXTRACTED_VOCAB.length}개를 담거나 바로 테스트해 보세요!
              </p>
            </div>
            <button
              type="button"
              onClick={() => openQuizWithSource('n3-random')}
              className="shrink-0 px-3.5 py-2.5 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-extrabold shadow-xs transition"
            >
              랜덤 어휘 테스트
            </button>
          </div>

          {/* Search & Unsaved Toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={exploreSearch}
                onChange={(e) => {
                  setExploreSearch(e.target.value);
                  setExploreLimit(EXPLORE_PAGE_SIZE);
                }}
                placeholder="단어, 읽기, 한국어 뜻, 출처 문법 검색..."
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {exploreSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setExploreSearch('');
                    setExploreLimit(EXPLORE_PAGE_SIZE);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  aria-label="검색어 지우기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOnlyUnsaved((prev) => !prev);
                setExploreLimit(EXPLORE_PAGE_SIZE);
              }}
              className={`shrink-0 px-3 py-2.5 rounded-xl text-xs font-bold border transition ${
                onlyUnsaved
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              미저장만
            </button>
          </div>

          {/* POS Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {POS_FILTER_CHIPS.map((chip) => {
              const active = explorePosFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => {
                    setExplorePosFilter(chip.key);
                    setExploreLimit(EXPLORE_PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
            검색 결과 <strong className="text-slate-800 dark:text-slate-200">{filteredExploreVocab.length}</strong>개 어휘
          </p>

          {/* Explore Word List */}
          {visibleExploreVocab.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              조건에 해당하는 예문 어휘가 없습니다.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleExploreVocab.map((item) => renderExploreWordCard(item))}

              {filteredExploreVocab.length > visibleExploreVocab.length && (
                <button
                  type="button"
                  onClick={() => setExploreLimit((prev) => prev + EXPLORE_PAGE_SIZE)}
                  className="w-full py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  더 보기 ({visibleExploreVocab.length} / {filteredExploreVocab.length})
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating Add Custom Word Button on Mobile */}
      <button
        type="button"
        onClick={openCreateModal}
        title="나만의 단어 직접 추가"
        aria-label="단어 직접 추가"
        className="fixed bottom-20 right-4 z-30 inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-extrabold shadow-lg shadow-indigo-600/30 transition"
      >
        <Plus className="w-4 h-4" />
        <span>단어 추가</span>
      </button>

      {/* Modals */}
      <VocabFormModal
        isOpen={isFormOpen}
        editingItem={editingItem}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            showBanner('✏️ 단어 정보가 수정되었습니다');
          } else if (saved) {
            showBanner(`⭐ "${saved.baseForm}" 단어가 내 단어장에 추가되었습니다`);
          }
        }}
      />

      <VocabQuizModal
        isOpen={isQuizOpen}
        initialSource={quizInitialSource}
        onClose={() => setIsQuizOpen(false)}
      />
    </div>
  );
}

export default VocabPage;
