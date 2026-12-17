import React from 'react';
import { Eye, Palette, RotateCcw, Type, ZoomIn } from 'lucide-react';
import {
  DEFAULT_READABILITY_PREFS,
  JapaneseFontScale,
  renderColoredJapaneseText,
  useReadabilityPrefs
} from '../lib/japaneseTypography';

export interface ReadabilityControlsProps {
  compact?: boolean;
  className?: string;
}

const SCALE_OPTIONS: Array<{
  value: JapaneseFontScale;
  shortLabel: string;
  subLabel: string;
}> = [
  { value: 'normal', shortLabel: '가 100%', subLabel: '기본 큰글씨' },
  { value: 'large', shortLabel: '가+ 115%', subLabel: '노안 추천' },
  { value: 'xlarge', shortLabel: '가++ 130%', subLabel: '특대 모드' }
];

export function ReadabilityControls({
  compact = false,
  className = ''
}: ReadabilityControlsProps) {
  const {
    fontScale,
    colorizeDakuten,
    enlargeKanjiRatio,
    setFontScale,
    toggleColorizeDakuten,
    toggleEnlargeKanjiRatio,
    resetPrefs
  } = useReadabilityPrefs();

  const isModified =
    fontScale !== DEFAULT_READABILITY_PREFS.fontScale ||
    colorizeDakuten !== DEFAULT_READABILITY_PREFS.colorizeDakuten ||
    enlargeKanjiRatio !== DEFAULT_READABILITY_PREFS.enlargeKanjiRatio;

  if (compact) {
    return (
      <div
        className={`rounded-2xl bg-slate-50/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 px-3 py-2 space-y-1.5 ${className}`.trim()}
        role="region"
        aria-label="노안 친화 일본어 시인성 빠른 설정"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 원터치 글자 크기 배율 버튼 */}
          <div
            className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 p-0.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs"
            role="group"
            aria-label="일본어 글자 크기 배율"
          >
            {SCALE_OPTIONS.map((opt) => {
              const active = fontScale === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFontScale(opt.value)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 탁음·반탁음 컬러 토글 & 한자 확대 토글 */}
          <div className="flex items-center flex-wrap gap-1.5">
            <button
              type="button"
              onClick={toggleColorizeDakuten}
              aria-pressed={colorizeDakuten}
              title="탁음(゛) 파랑 / 반탁음(゜) 분홍 컬러 구분"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                colorizeDakuten
                  ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span>゛゜컬러 {colorizeDakuten ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={toggleEnlargeKanjiRatio}
              aria-pressed={enlargeKanjiRatio}
              title="복잡한 한자 획수 1.22배 확대"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                enlargeKanjiRatio
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <ZoomIn className="w-3.5 h-3.5 shrink-0" />
              <span>한자확대 {enlargeKanjiRatio ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* 한눈에 보는 미니 컬러 범례 배지 */}
        {colorizeDakuten && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/10 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-200/70 dark:border-sky-800/60">
              탁음 ゛ 파랑: <strong className="font-jp font-bold">が·ば</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 dark:bg-rose-400/15 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200/70 dark:border-rose-800/60">
              반탁음 ゜ 분홍: <strong className="font-jp font-bold">ぱ·ぽ</strong>
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-4 ${className}`.trim()}
      aria-label="노안 친화 일본어 시인성 설정"
    >
      {/* Card Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              노안 친화 일본어 가독성 케어
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              큰 글씨 배율 · 한자 1.22배 확대 · 탁음(゛)/반탁음(゜) 컬러 구분
            </p>
          </div>
        </div>

        {isModified && (
          <button
            type="button"
            onClick={resetPrefs}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>추천값</span>
          </button>
        )}
      </div>

      {/* 1. 원터치 글자 크기 배율 버튼 */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Type className="w-3.5 h-3.5 text-indigo-500" />
          <span>일본어 예문·단어 크기 배율</span>
        </div>

        <div className="grid grid-cols-3 gap-2" role="group" aria-label="일본어 글자 크기 배율">
          {SCALE_OPTIONS.map((opt) => {
            const active = fontScale === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFontScale(opt.value)}
                aria-pressed={active}
                className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border text-center transition active:scale-[0.98] ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                }`}
              >
                <span className="text-sm font-extrabold">{opt.shortLabel}</span>
                <span
                  className={`text-[11px] mt-0.5 font-medium ${
                    active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.subLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 탁음·반탁음 컬러 구분 ON/OFF + 미니 컬러 범례 배지 */}
      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Palette className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>탁음(゛) · 반탁음(゜) 컬러 구분</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              작은 후리가나에서도 <strong className="font-semibold">ば(바)</strong>와{' '}
              <strong className="font-semibold">ぱ(파)</strong>를 색상만으로 즉시 구분합니다
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={colorizeDakuten}
            onClick={toggleColorizeDakuten}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
              colorizeDakuten ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
            }`}
          >
            <span className="sr-only">탁음·반탁음 컬러 구분 토글</span>
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                colorizeDakuten ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 미니 컬러 범례 배지 */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/10 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70">
            <span>탁음 ゛ 파랑:</span>
            <strong className="font-jp font-bold tracking-wide">が·ば·だ·ガ·バ</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 dark:bg-rose-400/15 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/70">
            <span>반탁음 ゜ 분홍:</span>
            <strong className="font-jp font-bold tracking-wide">ぱ·ぽ·ぴ·パ·ポ</strong>
          </span>
        </div>
      </div>

      {/* 3. 한자 비율 확대 ON/OFF 토글 */}
      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <ZoomIn className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>복잡한 한자(漢字) 1.22배 확대 비율</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            한자만 주변 히라가나보다 22% 더 크고 선명하게 띄워 획수가 한눈에 들어옵니다
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enlargeKanjiRatio}
          onClick={toggleEnlargeKanjiRatio}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
            enlargeKanjiRatio ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        >
          <span className="sr-only">한자 비율 확대 토글</span>
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
              enlargeKanjiRatio ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* 4. 실시간 시인성 미리보기 */}
      <div className="rounded-xl bg-indigo-50/50 dark:bg-indigo-950/25 border border-indigo-100 dark:border-indigo-900/50 px-3.5 py-3">
        <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
          실시간 미리보기
        </div>
        <div className="text-base text-slate-900 dark:text-slate-100">
          <span className="font-jp jp-furigana-text">
            <ruby className="mx-[0.5px]">
              {renderColoredJapaneseText('頑張', {
                colorizeDakuten,
                enlargeKanji: enlargeKanjiRatio,
                keyPrefix: 'pv-rb1'
              })}
              <rt>
                {renderColoredJapaneseText('がんば', {
                  colorizeDakuten,
                  enlargeKanji: false,
                  keyPrefix: 'pv-rt1'
                })}
              </rt>
            </ruby>
            {renderColoredJapaneseText('ったおかげで、', {
              colorizeDakuten,
              enlargeKanji: enlargeKanjiRatio,
              keyPrefix: 'pv-p1'
            })}
            <ruby className="mx-[0.5px]">
              {renderColoredJapaneseText('心配', {
                colorizeDakuten,
                enlargeKanji: enlargeKanjiRatio,
                keyPrefix: 'pv-rb2'
              })}
              <rt>
                {renderColoredJapaneseText('しんぱい', {
                  colorizeDakuten,
                  enlargeKanji: false,
                  keyPrefix: 'pv-rt2'
                })}
              </rt>
            </ruby>
            {renderColoredJapaneseText('なく', {
              colorizeDakuten,
              enlargeKanji: enlargeKanjiRatio,
              keyPrefix: 'pv-p2'
            })}
            <ruby className="mx-[0.5px]">
              {renderColoredJapaneseText('合格', {
                colorizeDakuten,
                enlargeKanji: enlargeKanjiRatio,
                keyPrefix: 'pv-rb3'
              })}
              <rt>
                {renderColoredJapaneseText('ごうかく', {
                  colorizeDakuten,
                  enlargeKanji: false,
                  keyPrefix: 'pv-rt3'
                })}
              </rt>
            </ruby>
            {renderColoredJapaneseText('できた！', {
              colorizeDakuten,
              enlargeKanji: enlargeKanjiRatio,
              keyPrefix: 'pv-p3'
            })}
          </span>
        </div>
      </div>
    </section>
  );
}

export default ReadabilityControls;
