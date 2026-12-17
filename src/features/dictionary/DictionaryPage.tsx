import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ALL_GRAMMARS } from '../../data';
import { CATEGORIES, CATEGORY_MAP } from '../../constants/categories';
import { SRS_STAGES } from '../../constants/srsIntervals';
import { formatRelativeReviewTime } from '../../lib/srsEngine';
import { FuriganaText } from '../../components/FuriganaText';
import { CategoryId, GrammarItem, SrsProgress } from '../../types/grammar';

type SrsFilterType = 'all' | 'unlearned' | 'learning';

interface GrammarSrsSummary {
  status: 'unlearned' | 'stage';
  maxStage: number;
  learnedCount: number;
  totalQuestions: number;
  nextDueAt: number | null;
}

/**
 * Strips [漢字|かんじ] markup while retaining BOTH kanji surface and kana reading
 * so users can search by either kanji or hiragana reading in examples.
 */
function buildSearchableText(grammar: GrammarItem): string {
  const parts: string[] = [
    grammar.expression,
    grammar.meaning,
    grammar.connection,
    grammar.nuance
  ];

  for (const sim of grammar.similarGrammars) {
    parts.push(sim.expression, sim.difference);
  }

  const extractMarkupBoth = (markup: string): string => {
    const surfaceOnly = markup.replace(/\[([^|\]]+)\|([^\]]+)\]/g, '$1');
    const readingOnly = markup.replace(/\[([^|\]]+)\|([^\]]+)\]/g, '$2');
    return `${surfaceOnly} ${readingOnly}`;
  };

  for (const cq of grammar.clozeQuestions) {
    parts.push(
      extractMarkupBoth(cq.fullSentence),
      cq.ttsText,
      cq.translation,
      ...cq.acceptedAnswers
    );
  }

  for (const mq of grammar.mcqQuestions) {
    parts.push(extractMarkupBoth(mq.sentenceWithBlank), mq.translation);
  }

  for (const v of grammar.vocab ?? []) {
    parts.push(v.surface, v.baseForm, v.reading, v.meaning);
  }

  return parts.join(' ').toLowerCase();
}

function summarizeGrammarSrs(
  grammar: GrammarItem,
  srsMap: Record<string, SrsProgress>
): GrammarSrsSummary {
  const totalQuestions = grammar.clozeQuestions.length;
  let hasAnyRecord = false;
  let maxStage = 0;
  let learnedCount = 0;
  let nextDueAt: number | null = null;

  for (const q of grammar.clozeQuestions) {
    const progress = srsMap[q.id];
    if (progress) {
      hasAnyRecord = true;
      if (progress.stage > maxStage) {
        maxStage = progress.stage;
      }
      if (progress.correctCount >= 1 || progress.stage >= 1) {
        learnedCount += 1;
      }
      if (nextDueAt === null || progress.nextReviewAt < nextDueAt) {
        nextDueAt = progress.nextReviewAt;
      }
    }
  }

  if (!hasAnyRecord) {
    return {
      status: 'unlearned',
      maxStage: -1,
      learnedCount: 0,
      totalQuestions,
      nextDueAt: null
    };
  }

  return {
    status: 'stage',
    maxStage,
    learnedCount,
    totalQuestions,
    nextDueAt
  };
}

function getStageBadgeStyle(status: 'unlearned' | 'stage', stage: number): {
  label: string;
  className: string;
} {
  if (status === 'unlearned' || stage < 0) {
    return {
      label: '미학습',
      className:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/70 dark:border-slate-700'
    };
  }

  if (stage === 0) {
    return {
      label: 'Stage 0 · 1시간 재확인',
      className:
        'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60'
    };
  }

  if (stage <= 3) {
    return {
      label: `Stage ${stage}`,
      className:
        'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/60'
    };
  }

  if (stage <= 6) {
    return {
      label: `Stage ${stage}`,
      className:
        'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60'
    };
  }

  const stageMeta = SRS_STAGES[stage];
  const isTopCycle = stage >= 9;
  return {
    label: isTopCycle ? `Stage ${stage} · 영구순환` : `Stage ${stage}`,
    className: stageMeta
      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70'
      : 'bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'
  };
}

export function DictionaryPage() {
  const srsMap = useAppStore((s) => s.srsMap);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);
  const [srsFilter, setSrsFilter] = useState<SrsFilterType>('all');

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const searchableIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const grammar of ALL_GRAMMARS) {
      map.set(grammar.id, buildSearchableText(grammar));
    }
    return map;
  }, []);

  const srsSummaryMap = useMemo(() => {
    const map = new Map<string, GrammarSrsSummary>();
    for (const grammar of ALL_GRAMMARS) {
      map.set(grammar.id, summarizeGrammarSrs(grammar, srsMap));
    }
    return map;
  }, [srsMap]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_GRAMMARS.length };
    for (const cat of CATEGORIES) {
      counts[cat.id] = 0;
    }
    for (const g of ALL_GRAMMARS) {
      counts[g.categoryId] = (counts[g.categoryId] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredGrammars = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return ALL_GRAMMARS.filter((grammar) => {
      if (selectedCategory !== 'all' && grammar.categoryId !== selectedCategory) {
        return false;
      }

      if (onlyBookmarks && !bookmarkSet.has(grammar.id)) {
        return false;
      }

      if (srsFilter !== 'all') {
        const summary = srsSummaryMap.get(grammar.id);
        const isLearned =
          summary !== undefined && summary.status === 'stage' && summary.maxStage >= 1;
        if (srsFilter === 'unlearned' && isLearned) return false;
        if (srsFilter === 'learning' && !isLearned) return false;
      }

      if (normalizedQuery.length > 0) {
        const haystack = searchableIndex.get(grammar.id) ?? '';
        const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
          if (!haystack.includes(token)) {
            return false;
          }
        }
      }

      return true;
    });
  }, [
    searchQuery,
    selectedCategory,
    onlyBookmarks,
    srsFilter,
    bookmarkSet,
    srsSummaryMap,
    searchableIndex
  ]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'all' ||
    onlyBookmarks ||
    srsFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setOnlyBookmarks(false);
    setSrsFilter('all');
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                N3 핵심 문법 사전
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                총 {ALL_GRAMMARS.length}개 문법 · 카드를 눌러 예문 단어와 유사 문법 비교
              </p>
            </div>
          </div>

          {/* Bookmark Only Toggle */}
          <button
            type="button"
            onClick={() => setOnlyBookmarks((prev) => !prev)}
            aria-pressed={onlyBookmarks}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
              onlyBookmarks
                ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700 shadow-sm'
                : 'bg-slate-100 text-slate-600 border border-transparent hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                onlyBookmarks ? 'fill-amber-500 text-amber-500' : 'text-amber-500'
              }`}
            />
            <span>북마크만</span>
            {bookmarks.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/80 dark:bg-slate-900/70 text-[11px]">
                {bookmarks.length}
              </span>
            )}
          </button>
        </div>

        {/* Integrated Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="문법 표현, 한국어 뜻, 접속, 예문 단어 검색..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Scrollable Category Filter Chips */}
        <div className="mt-3 -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            전체 ({categoryCounts.all ?? 0})
          </button>

          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.id ? 'all' : cat.id))
                }
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {String(cat.order).padStart(2, '0')}. {cat.shortTitle} ({count})
              </button>
            );
          })}
        </div>

        {/* Status Quick Sub-Filter & Result Count */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>
              검색 결과{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-bold">
                {filteredGrammars.length}
              </strong>
              개
            </span>
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: '전체' },
                { id: 'unlearned', label: '미학습' },
                { id: 'learning', label: '학습중' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSrsFilter(opt.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                  srsFilter === opt.id
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Selected Category Description Banner */}
      {selectedCategory !== 'all' && CATEGORY_MAP[selectedCategory] && (
        <div className="rounded-xl px-3.5 py-2.5 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
              {CATEGORY_MAP[selectedCategory].title}
            </div>
            <p className="text-[11px] text-indigo-600/90 dark:text-indigo-400 truncate">
              {CATEGORY_MAP[selectedCategory].description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 hover:underline shrink-0"
          >
            전체 보기
          </button>
        </div>
      )}

      {/* Grammar Cards List */}
      {filteredGrammars.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              조건에 맞는 문법을 찾지 못했어요
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              문법 표현이나 한국어 뜻, 예문 키워드로 다시 검색해 보세요.
            </p>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              필터 모두 초기화
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredGrammars.map((grammar) => {
            const catMeta = CATEGORY_MAP[grammar.categoryId];
            const isBookmarked = bookmarkSet.has(grammar.id);
            const srsInfo = srsSummaryMap.get(grammar.id) ?? {
              status: 'unlearned' as const,
              maxStage: -1,
              learnedCount: 0,
              totalQuestions: grammar.clozeQuestions.length,
              nextDueAt: null
            };
            const stageBadge = getStageBadgeStyle(srsInfo.status, srsInfo.maxStage);

            return (
              <div
                key={grammar.id}
                role="button"
                tabIndex={0}
                onClick={() => openGrammarModal(grammar.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openGrammarModal(grammar.id);
                  }
                }}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 p-4 shadow-sm hover:shadow transition cursor-pointer"
              >
                {/* Top Row: Category Badge + SRS Stage Badge + Bookmark Button */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                    {catMeta && (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${catMeta.badgeClass}`}
                      >
                        {catMeta.shortTitle}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${stageBadge.className}`}
                    >
                      {srsInfo.maxStage >= 7 && <Sparkles className="w-3 h-3" />}
                      {stageBadge.label}
                    </span>
                    {srsInfo.nextDueAt !== null && (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        · {formatRelativeReviewTime(srsInfo.nextDueAt)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBookmark(grammar.id);
                    }}
                    aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
                    className={`p-1.5 -mr-1 -mt-1 rounded-xl transition ${
                      isBookmarked
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                        : 'text-slate-300 dark:text-slate-600 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${isBookmarked ? 'fill-amber-400 text-amber-500' : ''}`}
                    />
                  </button>
                </div>

                {/* Middle Row: Grammar Expression & Meaning */}
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-jp text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                    <FuriganaText text={grammar.expression} />
                  </h2>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition shrink-0" />
                </div>

                <p className="mt-0.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                  {grammar.meaning}
                </p>

                {/* Connection Summary Box */}
                <div className="mt-2.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800 flex items-start gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                    접속
                  </span>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {grammar.connection}
                  </p>
                </div>

                {/* Similar Grammar Hint Pill if present */}
                {grammar.similarGrammars.length > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-400 dark:text-slate-500">
                      유사 비교:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {grammar.similarGrammars.slice(0, 2).map((sim, idx) => (
                        <span
                          key={`${grammar.id}-sim-${idx}`}
                          className="font-jp px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          <FuriganaText text={sim.expression} />
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DictionaryPage;
