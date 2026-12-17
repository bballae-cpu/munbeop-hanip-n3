import React from 'react';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Home,
  Infinity as InfinityIcon,
  RefreshCw,
  RotateCcw
} from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { SRS_STAGES } from '../../constants/srsIntervals';
import { formatRelativeReviewTime } from '../../lib/srsEngine';
import { useAppStore } from '../../store/useAppStore';
import { ClozeSessionConfig } from '../../types/contracts';
import { ClozeSessionRecord } from './clozeQueue';

export interface ClozeResultViewProps {
  mode: ClozeSessionConfig['mode'];
  title: string;
  badgeText: string;
  badgeClass: string;
  records: ClozeSessionRecord[];
  totalSubmissions: number;
  onContinueNextSet: () => void;
  onExit: () => void;
}

export function ClozeResultView({
  mode,
  title,
  badgeText,
  badgeClass,
  records,
  totalSubmissions,
  onContinueNextSet,
  onExit
}: ClozeResultViewProps) {
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);
  const maxSrsIntervalDays = useAppStore((s) => s.settings.maxSrsIntervalDays);

  const totalQuestions = records.length;
  const firstTryCorrectCount = records.filter((r) => r.firstTryCorrect).length;
  const retriedCount = totalQuestions - firstTryCorrectCount;
  const accuracy =
    totalQuestions > 0 ? Math.round((firstTryCorrectCount / totalQuestions) * 100) : 100;

  const stage0Count = records.filter((r) => r.finalSrs.stage === 0).length;
  const shortTermCount = records.filter(
    (r) => r.finalSrs.stage >= 1 && r.finalSrs.stage <= 3
  ).length;
  const midLongTermCount = records.filter((r) => r.finalSrs.stage >= 4).length;

  return (
    <div className="space-y-4 pb-8 animate-in fade-in slide-in-from-bottom-2 duration-200">
      {/* 히어로 결과 카드 */}
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white p-6 shadow-lg shadow-indigo-500/20 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur-sm">
            <Award className="w-4 h-4 text-amber-300" />
            <span>{badgeText} 세션 완료</span>
          </span>
          <span className="text-xs text-indigo-100 font-medium">{title}</span>
        </div>

        <div className="text-center py-2">
          <p className="text-indigo-100 text-xs font-semibold uppercase tracking-wider">
            첫 시도 정답률
          </p>
          <p className="text-5xl font-extrabold tracking-tight mt-1">{accuracy}%</p>
          <p className="text-sm text-indigo-100 mt-2">
            {retriedCount === 0
              ? `총 ${totalQuestions}문항을 한 번의 오답도 없이 완벽하게 통과했어요!`
              : `틀렸던 ${retriedCount}문항까지 모두 직접 입력해 100% 정답으로 마무리했어요!`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className="rounded-2xl bg-white/12 backdrop-blur-sm p-3 text-center">
            <p className="text-[11px] text-indigo-100">첫 시도 정답</p>
            <p className="text-lg font-bold mt-0.5">
              {firstTryCorrectCount} / {totalQuestions}
            </p>
          </div>
          <div className="rounded-2xl bg-white/12 backdrop-blur-sm p-3 text-center">
            <p className="text-[11px] text-indigo-100">재도전 정복</p>
            <p className="text-lg font-bold mt-0.5">{retriedCount}문항</p>
          </div>
          <div className="rounded-2xl bg-white/12 backdrop-blur-sm p-3 text-center">
            <p className="text-[11px] text-indigo-100">총 타이핑</p>
            <p className="text-lg font-bold mt-0.5">{totalSubmissions}회</p>
          </div>
        </div>
      </div>

      {/* 망각곡선 복습 예약 요약 카드 */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              망각곡선 복습 예약 요약
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            <InfinityIcon className="w-3.5 h-3.5" />
            졸업 없음 · 최대 {maxSrsIntervalDays}일 주기
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60 p-2.5 text-center">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              1시간 뒤 재확인
            </p>
            <p className="text-base font-bold text-rose-900 dark:text-rose-100 mt-0.5">
              {stage0Count}문항
            </p>
            <p className="text-[10px] text-rose-600/80 dark:text-rose-400">Stage 0</p>
          </div>

          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 p-2.5 text-center">
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              단기 기억 강화
            </p>
            <p className="text-base font-bold text-amber-900 dark:text-amber-100 mt-0.5">
              {shortTermCount}문항
            </p>
            <p className="text-[10px] text-amber-600/80 dark:text-amber-400">Stage 1~3</p>
          </div>

          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 p-2.5 text-center">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              중·장기 순환
            </p>
            <p className="text-base font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">
              {midLongTermCount}문항
            </p>
            <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400">Stage 4~9</p>
          </div>
        </div>

        {/* 문항별 예약 상세 리스트 */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-1">
          {records.map((rec) => {
            const stageMeta = SRS_STAGES[rec.finalSrs.stage] ?? SRS_STAGES[0];
            return (
              <button
                key={rec.questionId}
                type="button"
                onClick={() => openGrammarModal(rec.grammarId)}
                className="w-full py-2.5 px-1 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {rec.firstTryCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <RotateCcw className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                    <span className="font-jp font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      <FuriganaText text={rec.expression} />
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate pl-5.5 mt-0.5">
                    {rec.meaning}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      rec.finalSrs.stage === 0
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    }`}
                  >
                    Stage {rec.finalSrs.stage} · {formatRelativeReviewTime(rec.finalSrs.nextReviewAt)}
                  </span>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                    {stageMeta.shortLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2.5 leading-relaxed">
          💡 항목을 탭하면 문법 사전 상세 카드를 다시 볼 수 있어요. 모든 문법은 영구 졸업 없이 잊을 만할 때마다 다시 찾아옵니다.
        </p>
      </div>

      {/* 하단 액션 버튼 */}
      <div className="space-y-2.5 pt-1">
        {(mode === 'category' || mode === 'single-grammar') && (
          <button
            type="button"
            onClick={onContinueNextSet}
            className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-base shadow-md shadow-indigo-500/25 flex items-center justify-center gap-2 transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>
              {mode === 'category'
                ? '이어서 다음 세트 학습하기'
                : '이 문법 한 번 더 반복 연습하기'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onExit}
          className={`w-full py-3.5 px-5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition ${
            mode === 'category' || mode === 'single-grammar'
              ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              : `${badgeClass.includes('bg-') ? '' : ''} bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/25`
          }`}
        >
          <Home className="w-4 h-4" />
          <span>학습 홈으로 돌아가기</span>
        </button>
      </div>
    </div>
  );
}
