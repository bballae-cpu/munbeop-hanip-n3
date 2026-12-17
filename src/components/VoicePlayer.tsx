import React, { useEffect, useRef, useState } from 'react';
import { BookAudio, Repeat, Square, Volume2, VolumeX } from 'lucide-react';
import {
  cancelJapaneseSpeech,
  isJapaneseSpeechSupported,
  JapaneseSpeechState,
  speakAccurateJapanese,
  speakShadowingLoop,
  speakWordThenExample
} from '../lib/japaneseVoice';
import { useAppStore } from '../store/useAppStore';

export interface VoicePlayerProps {
  text: string;
  wordReading?: string;
  wordSurface?: string;
  rate?: number;
  compact?: boolean;
  className?: string;
}

type ActiveAction = 'single' | 'shadowing' | 'word-example' | null;

const INITIAL_SPEECH_STATE: JapaneseSpeechState = {
  isPlaying: false,
  phase: 'idle',
  rate: 1.0
};

export function VoicePlayer({
  text,
  wordReading,
  wordSurface,
  rate,
  compact = false,
  className = ''
}: VoicePlayerProps) {
  const storeRate = useAppStore((s) => s.settings?.ttsRate ?? 1.0);
  const effectiveRate = rate ?? storeRate ?? 1.0;

  const [speechState, setSpeechState] = useState<JapaneseSpeechState>(INITIAL_SPEECH_STATE);
  const [activeAction, setActiveAction] = useState<ActiveAction>(null);
  const mountedRef = useRef(true);
  const isPlayingHereRef = useRef(false);

  const supported = isJapaneseSpeechSupported();
  const hasExampleText = Boolean(text && text.trim());
  const hasWord = Boolean((wordSurface && wordSurface.trim()) || (wordReading && wordReading.trim()));
  const canPlayWordThenExample = hasWord && hasExampleText;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (isPlayingHereRef.current) {
        cancelJapaneseSpeech();
        isPlayingHereRef.current = false;
      }
    };
  }, []);

  const handleStateUpdate = (action: ActiveAction) => (nextState: JapaneseSpeechState) => {
    if (!mountedRef.current) return;
    isPlayingHereRef.current = nextState.isPlaying;
    setSpeechState(nextState);
    if (!nextState.isPlaying || nextState.phase === 'idle') {
      setActiveAction(null);
    } else {
      setActiveAction(action);
    }
  };

  const stopPlayback = () => {
    isPlayingHereRef.current = false;
    cancelJapaneseSpeech();
    setSpeechState(INITIAL_SPEECH_STATE);
    setActiveAction(null);
  };

  const handleSinglePlay = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!supported || !hasExampleText) return;

    if (speechState.isPlaying && activeAction === 'single') {
      stopPlayback();
      return;
    }

    setActiveAction('single');
    void speakAccurateJapanese({
      text,
      rate: effectiveRate,
      phase: 'speaking',
      label: `일반 재생 중 (${effectiveRate}x)`,
      onStateChange: handleStateUpdate('single')
    });
  };

  const handleShadowingPlay = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!supported || !hasExampleText) return;

    if (speechState.isPlaying && activeAction === 'shadowing') {
      stopPlayback();
      return;
    }

    setActiveAction('shadowing');
    void speakShadowingLoop(text, handleStateUpdate('shadowing'));
  };

  const handleWordThenExamplePlay = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!supported || !canPlayWordThenExample) return;

    if (speechState.isPlaying && activeAction === 'word-example') {
      stopPlayback();
      return;
    }

    setActiveAction('word-example');
    void speakWordThenExample(
      wordReading ?? '',
      wordSurface ?? wordReading ?? '',
      text,
      effectiveRate,
      handleStateUpdate('word-example')
    );
  };

  const getBadgeConfig = (): {
    badgeText: string;
    toneClass: string;
    barClass: string;
  } | null => {
    if (!speechState.isPlaying || speechState.phase === 'idle') {
      return null;
    }

    switch (speechState.phase) {
      case 'shadow-slow':
        return {
          badgeText: '🐢 느린 섀도잉 중 · 0.8x (1/2)',
          toneClass:
            'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/70',
          barClass: 'bg-amber-500 dark:bg-amber-400'
        };
      case 'shadow-natural':
        return {
          badgeText: '🐇 원어민 속도 중 · 1.0x (2/2)',
          toneClass:
            'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800/70',
          barClass: 'bg-emerald-500 dark:bg-emerald-400'
        };
      case 'word':
        return {
          badgeText: '단어 발음 중 (1/2)',
          toneClass:
            'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800/70',
          barClass: 'bg-violet-500 dark:bg-violet-400'
        };
      case 'example':
        return {
          badgeText: `예문 이어듣는 중 · ${speechState.rate}x (2/2)`,
          toneClass:
            'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800/70',
          barClass: 'bg-sky-500 dark:bg-sky-400'
        };
      case 'pause':
        return {
          badgeText: speechState.label ?? '다음 발음 준비 중...',
          toneClass:
            'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
          barClass: 'bg-slate-400 dark:bg-slate-500'
        };
      case 'speaking':
      default:
        return {
          badgeText: `일반 재생 중 · ${speechState.rate}x`,
          toneClass:
            'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800/70',
          barClass: 'bg-indigo-500 dark:bg-indigo-400'
        };
    }
  };

  const badge = getBadgeConfig();
  const btnPadding = compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm';
  const iconSize = compact ? 'w-3.5 h-3.5' : 'w-4 h-4';

  const isSingleActive = speechState.isPlaying && activeAction === 'single';
  const isShadowActive = speechState.isPlaying && activeAction === 'shadowing';
  const isWordExampleActive = speechState.isPlaying && activeAction === 'word-example';

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 sm:gap-2 ${className}`.trim()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* 1. 기본 [🔊 듣기] 버튼 */}
      <button
        type="button"
        onClick={handleSinglePlay}
        disabled={!supported || !hasExampleText}
        aria-label={isSingleActive ? '발음 재생 정지' : `정확한 발음 듣기 (${effectiveRate}x)`}
        title={
          !supported
            ? '이 브라우저에서는 음성 합성을 지원하지 않습니다'
            : isSingleActive
            ? '재생 중지'
            : `원어민 발음 듣기 (${effectiveRate}x)`
        }
        className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition select-none ${btnPadding} ${
          !supported || !hasExampleText
            ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
            : isSingleActive
            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30 ring-2 ring-indigo-500/25'
            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 active:scale-95 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70'
        }`}
      >
        {!supported ? (
          <VolumeX className={iconSize} />
        ) : isSingleActive ? (
          <Square className={`${iconSize} fill-current`} />
        ) : (
          <Volume2 className={iconSize} />
        )}
        <span>{isSingleActive ? '정지' : '🔊 듣기'}</span>
      </button>

      {/* 2. [🐢→🐇 2회 섀도잉] 버튼 */}
      <button
        type="button"
        onClick={handleShadowingPlay}
        disabled={!supported || !hasExampleText}
        aria-label={
          isShadowActive
            ? '2회 섀도잉 정지'
            : '느린 속도 0.8배속 후 보통 속도 1.0배속 2회 연속 섀도잉'
        }
        title="1회차 0.8x 느리게 또렷이 듣고, 2회차 1.0x 원어민 속도로 따라 읽는 섀도잉 훈련"
        className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition select-none ${btnPadding} ${
          !supported || !hasExampleText
            ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
            : isShadowActive
            ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/30 ring-2 ring-emerald-500/25'
            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 active:scale-95 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
        }`}
      >
        {isShadowActive ? (
          <Square className={`${iconSize} fill-current`} />
        ) : (
          <Repeat className={iconSize} />
        )}
        <span>{isShadowActive ? '섀도잉 정지' : '🐢→🐇 2회 섀도잉'}</span>
      </button>

      {/* 3. [단어+예문 이어듣기] 버튼 (wordSurface 또는 wordReading 제공 시 표시) */}
      {canPlayWordThenExample && (
        <button
          type="button"
          onClick={handleWordThenExamplePlay}
          disabled={!supported}
          aria-label={isWordExampleActive ? '단어와 예문 이어듣기 정지' : '단어 먼저 듣고 예문 이어듣기'}
          title="단어를 먼저 또렷하게 발음한 뒤 예문 전체를 자연스럽게 이어서 읽어줍니다"
          className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition select-none ${btnPadding} ${
            !supported
              ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
              : isWordExampleActive
              ? 'bg-violet-600 text-white shadow-sm shadow-violet-500/30 ring-2 ring-violet-500/25'
              : 'bg-violet-50 text-violet-700 hover:bg-violet-100 active:scale-95 dark:bg-violet-950/60 dark:text-violet-300 dark:hover:bg-violet-900/60'
          }`}
        >
          {isWordExampleActive ? (
            <Square className={`${iconSize} fill-current`} />
          ) : (
            <BookAudio className={iconSize} />
          )}
          <span>{isWordExampleActive ? '이어듣기 정지' : '단어+예문 이어듣기'}</span>
        </button>
      )}

      {/* 실시간 재생 상태 애니메이션 배지 */}
      {badge && (
        <span
          role="status"
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all ${badge.toneClass}`}
        >
          <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
            <span
              className={`w-0.5 h-2 rounded-full animate-bounce ${badge.barClass}`}
              style={{ animationDelay: '0ms', animationDuration: '650ms' }}
            />
            <span
              className={`w-0.5 h-3 rounded-full animate-bounce ${badge.barClass}`}
              style={{ animationDelay: '160ms', animationDuration: '650ms' }}
            />
            <span
              className={`w-0.5 h-1.5 rounded-full animate-bounce ${badge.barClass}`}
              style={{ animationDelay: '320ms', animationDuration: '650ms' }}
            />
          </span>
          <span>{badge.badgeText}</span>
        </span>
      )}
    </div>
  );
}

export default VoicePlayer;
