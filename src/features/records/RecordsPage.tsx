import { VoiceSelectorCard } from '../../components/VoiceSelectorCard';
import { ReadabilityControls } from '../../components/ReadabilityControls';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Flame,
  Infinity as InfinityIcon,
  Moon,
  Play,
  RefreshCw,
  Settings,
  Sun,
  Trash2,
  Upload,
  Volume2
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ALL_GRAMMARS, getGrammarById } from '../../data';
import { CATEGORY_MAP } from '../../constants/categories';
import { SRS_STAGES } from '../../constants/srsIntervals';
import { formatRelativeReviewTime, isWeakVocab } from '../../lib/srsEngine';
import { exportBackupJson, parseAndValidateBackupJson } from '../../lib/backup';
import { FuriganaText } from '../../components/FuriganaText';
import { BackupDataPayload, DailyStudyRecord } from '../../types/grammar';

function formatLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getDailyTotalCount(record?: DailyStudyRecord): number {
  if (!record) return 0;
  return (record.clozeSolved ?? 0) + (record.mcqSolved ?? 0) + (record.vocabReviewed ?? 0);
}

function getHeatmapCellClass(count: number, isSelected: boolean): string {
  const ring = isSelected ? 'ring-2 ring-indigo-600 dark:ring-indigo-400 ring-offset-1 dark:ring-offset-slate-900' : '';
  if (count <= 0) {
    return `bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500 ${ring}`;
  }
  if (count < 5) {
    return `bg-indigo-100 text-indigo-800 dark:bg-indigo-950/90 dark:text-indigo-200 ${ring}`;
  }
  if (count < 15) {
    return `bg-indigo-300 text-indigo-950 dark:bg-indigo-800 dark:text-indigo-100 ${ring}`;
  }
  if (count < 30) {
    return `bg-indigo-500 text-white dark:bg-indigo-600 dark:text-white ${ring}`;
  }
  return `bg-indigo-700 text-white dark:bg-indigo-500 dark:text-white font-extrabold ${ring}`;
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function RecordsPage() {
  const srsMap = useAppStore((s) => s.srsMap);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const wrongGrammarIds = useAppStore((s) => s.wrongGrammarIds);
  const vocabMap = useAppStore((s) => s.vocabMap);
  const dailyRecords = useAppStore((s) => s.dailyRecords);
  const quizBestScores = useAppStore((s) => s.quizBestScores);
  const settings = useAppStore((s) => s.settings);

  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const startClozeSession = useAppStore((s) => s.startClozeSession);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);
  const clearWrongGrammar = useAppStore((s) => s.clearWrongGrammar);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const toggleFurigana = useAppStore((s) => s.toggleFurigana);
  const toggleDarkMode = useAppStore((s) => s.toggleDarkMode);
  const importBackupData = useAppStore((s) => s.importBackupData);
  const resetAllProgress = useAppStore((s) => s.resetAllProgress);

  const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ============================================================================
  // 1) Streak & Recent 28 Days Calendar Computation
  // ============================================================================
  const { streakDays, totalActiveDays, totalSolvedAllTime, last28Days } = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Calculate current streak (counting today if studied, else continuing from yesterday)
    let streak = 0;
    const cursor = new Date(now);
    const todayTotal = getDailyTotalCount(dailyRecords[formatLocalDateKey(cursor)]);
    if (todayTotal > 0) {
      while (getDailyTotalCount(dailyRecords[formatLocalDateKey(cursor)]) > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    } else {
      cursor.setDate(cursor.getDate() - 1);
      while (getDailyTotalCount(dailyRecords[formatLocalDateKey(cursor)]) > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    // Total active days & cumulative questions/words solved
    let activeDays = 0;
    let cumulative = 0;
    for (const rec of Object.values(dailyRecords)) {
      const cnt = getDailyTotalCount(rec);
      if (cnt > 0) {
        activeDays += 1;
        cumulative += cnt;
      }
    }

    // Build chronological 28-day array ending today (4 weeks = 28 days)
    const days: {
      dateKey: string;
      dayNumber: number;
      monthNumber: number;
      weekdayLabel: string;
      totalCount: number;
      record?: DailyStudyRecord;
      isToday: boolean;
    }[] = [];

    for (let offset = 27; offset >= 0; offset -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = formatLocalDateKey(d);
      const rec = dailyRecords[key];
      days.push({
        dateKey: key,
        dayNumber: d.getDate(),
        monthNumber: d.getMonth() + 1,
        weekdayLabel: WEEKDAY_LABELS[d.getDay()],
        totalCount: getDailyTotalCount(rec),
        record: rec,
        isToday: offset === 0
      });
    }

    return {
      streakDays: streak,
      totalActiveDays: activeDays,
      totalSolvedAllTime: cumulative,
      last28Days: days
    };
  }, [dailyRecords]);

  const selectedDayInfo = useMemo(
    () => last28Days.find((d) => d.dateKey === selectedDateKey),
    [last28Days, selectedDateKey]
  );

  // ============================================================================
  // 2) Wrong Grammar Items & Weak Vocab Summary
  // ============================================================================
  const wrongGrammars = useMemo(() => {
    return wrongGrammarIds
      .map((id) => getGrammarById(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [wrongGrammarIds]);

  const weakVocabCount = useMemo(() => {
    return Object.values(vocabMap).filter((v) => isWeakVocab(v)).length;
  }, [vocabMap]);

  // ============================================================================
  // 3) Permanent Cyclic SRS (Stage 0~9) Distribution Computation
  // ============================================================================
  const srsStats = useMemo(() => {
    const totalClozeQuestions = ALL_GRAMMARS.reduce(
      (sum, g) => sum + g.clozeQuestions.length,
      0
    );
    const stageCounts = Array.from({ length: SRS_STAGES.length }, () => 0);
    const stageDueCounts = Array.from({ length: SRS_STAGES.length }, () => 0);
    const now = Date.now();

    let trackedCount = 0;
    let totalDueNow = 0;
    let soonestFutureReviewAt: number | null = null;

    for (const progress of Object.values(srsMap)) {
      const st = Math.min(SRS_STAGES.length - 1, Math.max(0, progress.stage));
      stageCounts[st] += 1;
      trackedCount += 1;

      if (progress.nextReviewAt <= now) {
        stageDueCounts[st] += 1;
        totalDueNow += 1;
      } else if (
        soonestFutureReviewAt === null ||
        progress.nextReviewAt < soonestFutureReviewAt
      ) {
        soonestFutureReviewAt = progress.nextReviewAt;
      }
    }

    const maxStageCount = Math.max(1, ...stageCounts);
    const unlearnedCount = Math.max(0, totalClozeQuestions - trackedCount);

    return {
      totalClozeQuestions,
      trackedCount,
      unlearnedCount,
      totalDueNow,
      soonestFutureReviewAt,
      stageCounts,
      stageDueCounts,
      maxStageCount
    };
  }, [srsMap]);

  // ============================================================================
  // 4) Backup Export / Import / Reset Handlers
  // ============================================================================
  const handleExportBackup = async () => {
    try {
      const payload: BackupDataPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        srsMap,
        bookmarks,
        wrongGrammarIds,
        vocabMap,
        dailyRecords,
        quizBestScores,
        settings
      };
      await exportBackupJson(payload);
      setBackupNotice({
        type: 'success',
        message: '학습 기록 JSON 백업 파일을 저장했습니다.'
      });
    } catch (err) {
      setBackupNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : '백업 파일을 내보내는 중 오류가 발생했습니다.'
      });
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      importBackupData(validated);
      const srsCount = Object.keys(validated.srsMap).length;
      const vocabCount = Object.keys(validated.vocabMap).length;
      setBackupNotice({
        type: 'success',
        message: `복원 완료! (문법 복습 기록 ${srsCount}건 · 단어 기록 ${vocabCount}건)`
      });
    } catch (err) {
      setBackupNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : '백업 파일을 읽거나 검증하는 데 실패했습니다.'
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmReset = () => {
    resetAllProgress();
    setConfirmResetStep(false);
    setBackupNotice({
      type: 'success',
      message: '모든 학습 진행 기록이 초기 상태로 리셋되었습니다.'
    });
  };

  return (
    <div className="space-y-4 pb-8">
      {/* 1. Daily Study Calendar & Streak Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/70 text-orange-500 flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                학습 달력 & 연속 기록
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                최근 28일(4주) 문법·단어 일별 학습 히트맵
              </p>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/60 border border-orange-200/70 dark:border-orange-800/60 text-right">
            <div className="text-[10px] font-semibold text-orange-600 dark:text-orange-400">
              연속 학습
            </div>
            <div className="text-sm font-extrabold text-orange-700 dark:text-orange-300">
              {streakDays}일째 🔥
            </div>
          </div>
        </div>

        {/* Summary Mini Metrics */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-center">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">누적 출석</div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              {totalActiveDays}일
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-center">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">누적 학습량</div>
            <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
              {totalSolvedAllTime}회
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('vocab')}
            className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-950/70 text-center transition"
          >
            <div className="text-[11px] text-amber-700 dark:text-amber-400">취약 단어</div>
            <div className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
              {weakVocabCount}개 →
            </div>
          </button>
        </div>

        {/* 28-Day (4 Weeks) Heatmap Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> 날짜를 누르면 상세 학습량을 볼 수 있어요
            </span>
            <div className="flex items-center gap-1">
              <span>적음</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-100 dark:bg-slate-800 inline-block" />
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-200 dark:bg-indigo-900 inline-block" />
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-400 dark:bg-indigo-700 inline-block" />
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-700 dark:bg-indigo-500 inline-block" />
              <span>많음</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {last28Days.map((day) => {
              const isSelected = day.dateKey === selectedDateKey;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(day.dateKey)}
                  title={`${day.dateKey} (${day.weekdayLabel}) · 총 ${day.totalCount}회 학습`}
                  className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center transition ${getHeatmapCellClass(
                    day.totalCount,
                    isSelected
                  )}`}
                >
                  <span className="text-[9px] opacity-75">{day.weekdayLabel}</span>
                  <span className="text-xs font-bold leading-tight">
                    {day.dayNumber === 1 ? `${day.monthNumber}/1` : day.dayNumber}
                  </span>
                  <span className="text-[9px] font-semibold mt-0.5">
                    {day.totalCount > 0 ? `${day.totalCount}` : '·'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Date Detail Pill */}
          {selectedDayInfo && (
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {selectedDayInfo.dateKey} ({selectedDayInfo.weekdayLabel})
                {selectedDayInfo.isToday ? ' · 오늘' : ''}
              </span>
              {selectedDayInfo.record && selectedDayInfo.totalCount > 0 ? (
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  빈칸 <strong>{selectedDayInfo.record.clozeSolved}</strong> · 퀴즈{' '}
                  <strong>{selectedDayInfo.record.mcqSolved}</strong> · 단어{' '}
                  <strong>{selectedDayInfo.record.vocabReviewed}</strong>
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">학습 기록 없음</span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. Grammar Wrong Answer Note Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                문법 오답노트 ({wrongGrammars.length})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                빈칸 입력이나 실전 퀴즈에서 틀린 취약 문법 집중 관리
              </p>
            </div>
          </div>

          {wrongGrammars.length > 0 && (
            <button
              type="button"
              onClick={() => startClozeSession({ mode: 'wrong-note' })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>오답 집중 빈칸 복습</span>
            </button>
          )}
        </div>

        {wrongGrammars.length === 0 ? (
          <div className="py-6 px-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 text-center space-y-1">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              오답노트에 남아 있는 취약 문법이 없습니다!
            </p>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
              문제를 풀다 틀린 문법이 생기면 이곳에 자동으로 모아 드려요.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
            {wrongGrammars.map((grammar) => {
              const catMeta = CATEGORY_MAP[grammar.categoryId];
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
                  className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/25 border border-rose-100 dark:border-rose-900/50 hover:border-rose-300 dark:hover:border-rose-700 flex items-center justify-between gap-2.5 cursor-pointer transition"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {catMeta && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${catMeta.badgeClass}`}
                        >
                          {catMeta.shortTitle}
                        </span>
                      )}
                      <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                        <FuriganaText text={grammar.expression} />
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 truncate">
                      {grammar.meaning}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {grammar.connection}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearWrongGrammar(grammar.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>극복 완료</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Permanent Cyclic Forgetting Curve (Stage 0~9) Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                영구 순환 망각곡선 현황 (Stage 0~9)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                졸업 제외 없이 Stage 9 도달 후에도 최대 {settings.maxSrsIntervalDays}일 주기로 순환 복습
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
            <InfinityIcon className="w-3 h-3" />
            영구 유지
          </span>
        </div>

        {/* Queue Status Bar */}
        <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 dark:text-slate-300">
            학습 진입 문항:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {srsStats.trackedCount}
            </strong>{' '}
            / {srsStats.totalClozeQuestions}개
          </span>

          {srsStats.totalDueNow > 0 ? (
            <button
              type="button"
              onClick={() => startClozeSession({ mode: 'srs-review' })}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              지금 복습 대기 {srsStats.totalDueNow}개 →
            </button>
          ) : srsStats.soonestFutureReviewAt !== null ? (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              다음 복습: {formatRelativeReviewTime(srsStats.soonestFutureReviewAt)}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">미학습 {srsStats.unlearnedCount}개</span>
          )}
        </div>

        {/* Stage 0 ~ Stage 9 Horizontal Bar Chart */}
        <div className="space-y-2">
          {SRS_STAGES.map((stageMeta) => {
            const count = srsStats.stageCounts[stageMeta.stage] ?? 0;
            const dueCount = srsStats.stageDueCounts[stageMeta.stage] ?? 0;
            const widthPercent =
              count > 0 ? Math.max(6, Math.round((count / srsStats.maxStageCount) * 100)) : 0;

            const dynamicShortLabel =
              stageMeta.stage === 9
                ? `${settings.maxSrsIntervalDays}일 영구순환`
                : stageMeta.stage === 8 && settings.maxSrsIntervalDays === 90
                  ? '90일 상한'
                  : stageMeta.shortLabel;

            const barColor =
              stageMeta.stage === 0
                ? 'bg-rose-500 dark:bg-rose-400'
                : stageMeta.stage <= 3
                  ? 'bg-sky-500 dark:bg-sky-400'
                  : stageMeta.stage <= 6
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-indigo-600 dark:bg-indigo-400';

            return (
              <div key={stageMeta.stage} className="flex items-center gap-2 text-xs">
                <div className="w-28 shrink-0 flex items-center justify-between pr-1">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Stage {stageMeta.stage}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    {dynamicShortLabel}
                  </span>
                </div>

                <div className="flex-1 h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${widthPercent}%` }}
                  />
                </div>

                <div className="w-16 text-right shrink-0">
                  <span className="font-bold text-slate-800 dark:text-slate-200">{count}개</span>
                  {dueCount > 0 && (
                    <span className="ml-1 text-[10px] font-bold text-rose-500">
                      ({dueCount})
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Study Environment Settings Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              학습 환경 설정
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              후리가나, 일본어 음성 속도, 다크모드 및 영구 복습 주기 설정
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* Toggle 1: Show Furigana */}
          <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                한자 위 후리가나 기본 표시
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                예문과 단어의 한자 위에 히라가나 읽기를 표시합니다
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showFurigana}
              onClick={toggleFurigana}
              className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                settings.showFurigana
                  ? 'bg-indigo-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.showFurigana ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Toggle 2: Auto-play TTS on Answer */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                정답 확인 시 일본어 음성 자동 재생
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                빈칸 제출 및 퀴즈 선택 즉시 완성 예문을 읽어 줍니다
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoPlayTtsOnAnswer}
              onClick={() =>
                updateSettings({ autoPlayTtsOnAnswer: !settings.autoPlayTtsOnAnswer })
              }
              className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                settings.autoPlayTtsOnAnswer
                  ? 'bg-indigo-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.autoPlayTtsOnAnswer ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Segment 3: Japanese TTS Rate */}
          <div className="py-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
              <span>일본어 TTS 음성 속도</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { rate: 0.8, label: '0.8x 느리게' },
                  { rate: 1.0, label: '1.0x 보통' },
                  { rate: 1.2, label: '1.2x 빠르게' }
                ] as const
              ).map((opt) => {
                const active = settings.ttsRate === opt.rate;
                return (
                  <button
                    key={opt.rate}
                    type="button"
                    onClick={() => updateSettings({ ttsRate: opt.rate })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggle 4: Dark Mode */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {settings.darkMode ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  다크모드
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  어두운 환경에서 눈의 피로를 줄여 줍니다
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.darkMode}
              onClick={toggleDarkMode}
              className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                settings.darkMode ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Segment 5: Permanent SRS Max Interval Limit */}
          <div className="pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                영구 복습 최대 주기 한도 설정
              </span>
              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                졸업 없음 · 평생 기억 유지
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              단어와 문법은 안 쓰면 잊어버리므로 졸업 없이 선택한 최대 주기마다 다시 복습합니다.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {(
                [
                  { days: 90, title: '90일', sub: '3개월 주기' },
                  { days: 180, title: '180일', sub: '6개월·권장' },
                  { days: 365, title: '365일', sub: '1년 주기' }
                ] as const
              ).map((opt) => {
                const active = settings.maxSrsIntervalDays === opt.days;
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => updateSettings({ maxSrsIntervalDays: opt.days })}
                    className={`py-2 px-2 rounded-xl border text-center transition ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.title}</div>
                    <div
                      className={`text-[10px] ${
                        active ? 'text-indigo-100' : 'text-slate-400 dark:text-slate-400'
                      }`}
                    >
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4-1. 일본어 원어민 목소리 선택 & 테스트 */}
      <VoiceSelectorCard />

      {/* 4-2. 노안 친화 글자 크기 · 탁음/반탁음 색상 상세 설정 */}
      <ReadabilityControls />

      {/* 5. JSON Backup, Restore & 2-Step Reset Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <RefreshCw className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              데이터 백업 및 복원
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              기기 변경 전 JSON 파일로 모든 복습 단계·단어장·기록을 안전하게 보관하세요
            </p>
          </div>
        </div>

        {backupNotice && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
              backupNotice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
                : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
            }`}
          >
            <span>{backupNotice.message}</span>
            <button
              type="button"
              onClick={() => setBackupNotice(null)}
              className="text-[11px] underline shrink-0"
            >
              닫기
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="py-2.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            <Download className="w-4 h-4" />
            <span>학습 기록 JSON 내보내기(백업)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Upload className="w-4 h-4" />
            <span>JSON 파일에서 복원하기</span>
          </button>
        </div>

        {/* 2-Step Confirmation Reset */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          {!confirmResetStep ? (
            <button
              type="button"
              onClick={() => setConfirmResetStep(true)}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center gap-1.5 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>전체 학습 기록 초기화</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 space-y-2.5">
              <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                정말 모든 문법 복습 기록, 내 단어장, 오답노트, 달력 기록을 초기화할까요?
              </p>
              <p className="text-[11px] text-rose-600 dark:text-rose-300">
                초기화 후에는 되돌릴 수 없습니다. 먼저 JSON 백업 파일을 내려받는 것을 권장합니다.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetStep(false)}
                  className="py-2 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white"
                >
                  영구 초기화 실행
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default RecordsPage;
