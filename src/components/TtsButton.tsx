import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TtsButtonProps } from '../types/contracts';
import { isTtsSupported, speakJapanese, stopSpeaking } from '../lib/tts';
import { useAppStore } from '../store/useAppStore';

export type { TtsButtonProps };

export function TtsButton({
  text,
  size = 'md',
  label,
  className = ''
}: TtsButtonProps) {
  const ttsRate = useAppStore((s) => s.settings.ttsRate);
  const [isPlaying, setIsPlaying] = useState(false);
  const pollRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const supported = isTtsSupported();

  const clearTimers = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!supported || !text.trim()) return;

    if (isPlaying) {
      stopSpeaking();
      clearTimers();
      setIsPlaying(false);
      return;
    }

    clearTimers();
    setIsPlaying(true);
    speakJapanese(text, ttsRate);

    const startedAt = Date.now();
    const estimatedMaxMs = Math.max(2200, Math.min(10000, text.length * 220));

    pollRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const synthSpeaking =
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        window.speechSynthesis.speaking;

      if (elapsed > 350 && !synthSpeaking) {
        clearTimers();
        setIsPlaying(false);
      }
    }, 180);

    timeoutRef.current = window.setTimeout(() => {
      clearTimers();
      setIsPlaying(false);
    }, estimatedMaxMs);
  };

  const sizeStyles = {
    sm: {
      button: label ? 'px-2.5 py-1 text-xs gap-1.5' : 'p-1.5',
      icon: 'w-3.5 h-3.5'
    },
    md: {
      button: label ? 'px-3 py-1.5 text-xs gap-1.5' : 'p-2',
      icon: 'w-4 h-4'
    },
    lg: {
      button: label ? 'px-3.5 py-2 text-sm gap-2' : 'p-2.5',
      icon: 'w-5 h-5'
    }
  }[size];

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!supported || !text.trim()}
      aria-label={label ?? (isPlaying ? '발음 재생 중지' : '일본어 발음 듣기')}
      title={
        !supported
          ? '이 브라우저에서는 음성 합성을 지원하지 않습니다'
          : isPlaying
          ? `재생 중 (${ttsRate}x) · 탭하여 중지`
          : `일본어 발음 듣기 (${ttsRate}x)`
      }
      className={`inline-flex items-center justify-center rounded-full font-medium transition select-none shrink-0 ${
        !supported
          ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
          : isPlaying
          ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30 ring-4 ring-indigo-500/20 dark:ring-indigo-400/25'
          : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 active:scale-95 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70'
      } ${sizeStyles.button} ${className}`.trim()}
    >
      {supported ? (
        <Volume2 className={`${sizeStyles.icon} ${isPlaying ? 'animate-pulse' : ''}`} />
      ) : (
        <VolumeX className={sizeStyles.icon} />
      )}
      {label && <span>{label}</span>}
    </button>
  );
}

export default TtsButton;
