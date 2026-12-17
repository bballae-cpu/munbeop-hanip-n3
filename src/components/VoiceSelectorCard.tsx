import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gauge,
  HelpCircle,
  RefreshCw,
  Repeat,
  Sparkles,
  Square,
  Volume2
} from 'lucide-react';
import {
  cancelJapaneseSpeech,
  getPreferredJapaneseVoiceURI,
  getRankedJapaneseVoiceMetas,
  isJapaneseSpeechSupported,
  JA_VOICE_CHANGED_EVENT,
  JapaneseSpeechState,
  JapaneseVoiceMeta,
  pickBestJapaneseVoice,
  setPreferredJapaneseVoiceURI,
  speakAccurateJapanese,
  speakShadowingLoop,
  subscribeJapaneseVoices
} from '../lib/japaneseVoice';
import { useAppStore } from '../store/useAppStore';
import { UserSettings } from '../types/grammar';

export interface VoiceSelectorCardProps {
  className?: string;
  sampleMarkup?: string;
  sampleTranslation?: string;
}

const DEFAULT_SAMPLE_MARKUP =
  '[雨|あめ]が[止|や]んだおかげで、[今日|きょう]の[試合|しあい]に[間|ま]に[合|あ]いました。';
const DEFAULT_SAMPLE_TRANSLATION =
  '비가 그친 덕분에, 오늘 시합에 시간에 맞춰 도착했습니다.';

const RATE_OPTIONS: ReadonlyArray<{
  value: UserSettings['ttsRate'];
  label: string;
  desc: string;
}> = [
  { value: 0.8, label: '0.8x', desc: '또렷·느리게' },
  { value: 1.0, label: '1.0x', desc: '원어민 보통' },
  { value: 1.2, label: '1.2x', desc: '실전 빠르게' }
];

export function VoiceSelectorCard({
  className = '',
  sampleMarkup = DEFAULT_SAMPLE_MARKUP,
  sampleTranslation = DEFAULT_SAMPLE_TRANSLATION
}: VoiceSelectorCardProps) {
  const ttsRate = useAppStore((s) => s.settings?.ttsRate ?? 1.0);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [voices, setVoices] = useState<JapaneseVoiceMeta[]>(() =>
    getRankedJapaneseVoiceMetas()
  );
  const [selectedURI, setSelectedURI] = useState<string>(
    () => getPreferredJapaneseVoiceURI() ?? ''
  );
  const [speechState, setSpeechState] = useState<JapaneseSpeechState>({
    isPlaying: false,
    phase: 'idle',
    rate: ttsRate
  });
  const [testMode, setTestMode] = useState<'sample' | 'shadow' | null>(null);
  const [showOsGuide, setShowOsGuide] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const isPlayingHereRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  const supported = isJapaneseSpeechSupported();

  useEffect(() => {
    mountedRef.current = true;

    const unsubscribe = subscribeJapaneseVoices((nextVoices) => {
      if (!mountedRef.current) return;
      setVoices(nextVoices);
    });

    const handleExternalVoiceChange = () => {
      if (!mountedRef.current) return;
      setSelectedURI(getPreferredJapaneseVoiceURI() ?? '');
    };

    window.addEventListener(JA_VOICE_CHANGED_EVENT, handleExternalVoiceChange);

    return () => {
      mountedRef.current = false;
      unsubscribe();
      window.removeEventListener(JA_VOICE_CHANGED_EVENT, handleExternalVoiceChange);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      if (isPlayingHereRef.current) {
        cancelJapaneseSpeech();
        isPlayingHereRef.current = false;
      }
    };
  }, []);

  const autoBestVoice = useMemo(() => {
    return voices.length > 0 ? voices[0] : undefined;
  }, [voices]);

  const activeResolvedVoice = useMemo(() => {
    return pickBestJapaneseVoice(selectedURI || undefined);
  }, [voices, selectedURI]);

  const flashSavedNotice = (msg: string) => {
    setSavedNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) {
        setSavedNotice(null);
      }
    }, 2200);
  };

  const handleSelectVoice = (voiceURI: string) => {
    setSelectedURI(voiceURI);
    setPreferredJapaneseVoiceURI(voiceURI || null);
    flashSavedNotice(
      voiceURI ? '선택한 일본어 원어민 목소리가 저장되었습니다.' : '자동 최고 품질 보이스로 설정되었습니다.'
    );
  };

  const handleSelectRate = (nextRate: UserSettings['ttsRate']) => {
    updateSettings?.({ ttsRate: nextRate });
    flashSavedNotice(`기본 발음 속도가 ${nextRate}x로 저장되었습니다.`);
  };

  const handleRefreshVoices = () => {
    const refreshed = getRankedJapaneseVoiceMetas();
    setVoices(refreshed);
    flashSavedNotice(
      refreshed.length > 0
        ? `일본어 음성 ${refreshed.length}개를 불러왔습니다.`
        : '아직 감지된 일본어 음성이 없습니다. 아래 OS별 추가 방법을 확인해 주세요.'
    );
  };

  const stopTestPlayback = () => {
    isPlayingHereRef.current = false;
    cancelJapaneseSpeech();
    setSpeechState({ isPlaying: false, phase: 'idle', rate: ttsRate });
    setTestMode(null);
  };

  const handlePlaySample = () => {
    if (!supported) return;

    if (speechState.isPlaying && testMode === 'sample') {
      stopTestPlayback();
      return;
    }

    setTestMode('sample');
    void speakAccurateJapanese({
      text: sampleMarkup,
      rate: ttsRate,
      preferredVoiceURI: selectedURI || undefined,
      onStateChange: (next) => {
        if (!mountedRef.current) return;
        isPlayingHereRef.current = next.isPlaying;
        setSpeechState(next);
        if (!next.isPlaying) {
          setTestMode(null);
        }
      }
    });
  };

  const handlePlayShadowSample = () => {
    if (!supported) return;

    if (speechState.isPlaying && testMode === 'shadow') {
      stopTestPlayback();
      return;
    }

    setTestMode('shadow');
    void speakShadowingLoop(sampleMarkup, (next) => {
      if (!mountedRef.current) return;
      isPlayingHereRef.current = next.isPlaying;
      setSpeechState(next);
      if (!next.isPlaying) {
        setTestMode(null);
      }
    });
  };

  const noJapaneseVoices = supported && voices.length === 0;
  const shouldDisplayOsGuide = noJapaneseVoices || showOsGuide;

  const displaySamplePlain = sampleMarkup.replace(/\[([^\[\]|]+)\|([^\[\]|]+)\]/g, '$1($2)');

  return (
    <section
      aria-label="일본어 원어민 목소리 및 발음 속도 설정"
      className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`.trim()}
    >
      {/* 헤더 영역 */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
              <Volume2 className="h-4 w-4" />
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              일본어 원어민 목소리 & 발음 설정
            </h3>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            동음이의어 한자 오독 방지 엔진이 적용된 자연스러운 원어민 음성을 선택하고 테스트하세요.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshVoices}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          title="기기 일본어 음성 목록 새로고침"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>목록 새로고침</span>
        </button>
      </div>

      {/* 브라우저 TTS 미지원 안내 */}
      {!supported && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>이 브라우저에서는 Web Speech 음성 합성을 지원하지 않습니다.</span>
          </div>
          <p className="mt-1 text-rose-700/90 dark:text-rose-300/90">
            Chrome, Microsoft Edge, Safari 최신 브라우저에서 이용하시면 고품질 일본어 원어민 음성을 들으실 수 있습니다.
          </p>
        </div>
      )}

      {/* 발음 속도 선택 (0.8x / 1.0x / 1.2x) */}
      {supported && (
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <Gauge className="h-4 w-4 text-indigo-500" />
            <span>기본 발음 속도</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {RATE_OPTIONS.map((opt) => {
              const isSelected = ttsRate === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectRate(opt.value)}
                  aria-pressed={isSelected}
                  className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition select-none ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/90 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-sm sm:text-base font-bold">{opt.label}</span>
                  <span className="text-[11px] sm:text-xs opacity-80">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 일본어 보이스 선택 (드롭다운 빠른 선택 + 라디오 리스트) */}
      {supported && voices.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label
              htmlFor="ja-voice-select"
              className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              일본어 원어민 목소리 선택 ({voices.length}개 사용 가능)
            </label>
            {activeResolvedVoice && (
              <span className="text-[11px] sm:text-xs text-indigo-600 dark:text-indigo-300 font-medium truncate max-w-full">
                현재 적용: {activeResolvedVoice.name}
              </span>
            )}
          </div>

          {/* 드롭다운 셀렉터 (모바일 및 다수 보이스 환경 빠른 전환용) */}
          <div className="mb-2.5">
            <select
              id="ja-voice-select"
              value={selectedURI}
              onChange={(e) => handleSelectVoice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">
                ✨ 자동 최고 품질 원어민 보이스 추천
                {autoBestVoice ? ` (${autoBestVoice.name})` : ''}
              </option>
              {voices.map((meta) => (
                <option key={meta.voiceURI} value={meta.voiceURI}>
                  {meta.isPremiumNatural ? `[${meta.qualityLabel}] ` : ''}
                  {meta.name} ({meta.lang})
                </option>
              ))}
            </select>
          </div>

          {/* 라디오 카드 리스트 */}
          <div
            role="radiogroup"
            aria-label="일본어 보이스 상세 목록"
            className="max-h-60 overflow-y-auto space-y-1.5 pr-1"
          >
            {/* 자동 추천 라디오 옵션 */}
            <label
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition ${
                selectedURI === ''
                  ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <input
                  type="radio"
                  name="munbeop-ja-voice"
                  value=""
                  checked={selectedURI === ''}
                  onChange={() => handleSelectVoice('')}
                  className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      자동 최고 품질 선택
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-200">
                      <Sparkles className="h-3 w-3" />
                      기본 추천
                    </span>
                  </div>
                  {autoBestVoice && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      자동 매칭됨: {autoBestVoice.name}
                    </p>
                  )}
                </div>
              </div>
            </label>

            {voices.map((meta) => {
              const checked = selectedURI === meta.voiceURI;
              return (
                <label
                  key={meta.voiceURI}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition ${
                    checked
                      ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="radio"
                      name="munbeop-ja-voice"
                      value={meta.voiceURI}
                      checked={checked}
                      onChange={() => handleSelectVoice(meta.voiceURI)}
                      className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {meta.name}
                        </span>
                        {meta.isPremiumNatural && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                            <Sparkles className="h-3 w-3" />
                            추천·자연음
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{meta.lang}</span>
                        <span>·</span>
                        <span>{meta.localService ? '기기 내장 음성' : '고음질 네트워크 자연음'}</span>
                      </div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 일본어 음성 팩 미설치 경고 배너 */}
      {noJapaneseVoices && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs sm:text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold">
                현재 기기/브라우저에 설치된 일본어(`ja-JP`) 음성 팩이 감지되지 않았습니다.
              </p>
              <p className="mt-1 text-amber-800/90 dark:text-amber-300/90">
                아래 OS별 안내에 따라 일본어 음성 팩을 추가한 뒤 <strong>[목록 새로고침]</strong>을 누르시면 자연스러운 원어민 발음을 들으실 수 있습니다.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 샘플 문장 즉시 테스트 박스 */}
      {supported && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            샘플 문장 발음 테스트 (한자 오독 방지 적용)
          </div>
          <p className="mt-1 font-jp text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
            {displaySamplePlain}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {sampleTranslation}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlaySample}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition select-none ${
                speechState.isPlaying && testMode === 'sample'
                  ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'
                  : 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 active:scale-95'
              }`}
            >
              {speechState.isPlaying && testMode === 'sample' ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>샘플 재생 정지</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>🔊 샘플 문장 들어보기 ({ttsRate}x)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePlayShadowSample}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition select-none ${
                speechState.isPlaying && testMode === 'shadow'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 active:scale-95 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              {speechState.isPlaying && testMode === 'shadow' ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>섀도잉 정지</span>
                </>
              ) : (
                <>
                  <Repeat className="h-3.5 w-3.5" />
                  <span>🐢→🐇 섀도잉 체험</span>
                </>
              )}
            </button>

            {speechState.isPlaying && speechState.label && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
                <span className="h-2 w-2 rounded-full bg-indigo-500 animate-ping" />
                {speechState.label}
              </span>
            )}
          </div>
        </div>
      )}

      {/* 저장 완료 피드백 토스트 메시지 */}
      {savedNotice && (
        <div
          role="status"
          className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* OS별 일본어 원어민 음성 팩 추가 안내 (음성 미설치 시 자동 펼침, 설치 시 토글 제공) */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        {!noJapaneseVoices && (
          <button
            type="button"
            onClick={() => setShowOsGuide((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-xs sm:text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4 text-indigo-500" />
              <span>더 자연스러운 일본어 원어민 음성 추가 팁 (Windows · iOS · Android)</span>
            </span>
            {showOsGuide ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>
        )}

        {shouldDisplayOsGuide && (
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                💻 Windows 10 / 11
              </div>
              <p className="leading-relaxed">
                <strong>설정 → 시간 및 언어 → 언어 및 지역</strong>에서 <strong>일본어</strong> 추가 후 &lsquo;음성(텍스트 음성 변환)&rsquo; 팩 설치. 특히 <strong>Edge 브라우저</strong>를 쓰시면 초자연음 <em>Nanami / Keita (Natural)</em>를 무료로 사용할 수 있습니다!
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                📱 iPhone / iPad (iOS)
              </div>
              <p className="leading-relaxed">
                <strong>설정 → 손쉬운 사용 → 콘텐츠 말하기 → 음성 → 일본어</strong>에서 <strong>Kyoko</strong> 또는 <strong>Otoya (고품질/프리미엄)</strong> 음성을 다운로드하면 훨씬 자연스러운 억양으로 재생됩니다.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                🤖 Android (갤럭시 등)
              </div>
              <p className="leading-relaxed">
                <strong>설정 → 일반 → 텍스트 음성 변환(TTS)</strong>에서 기본 엔진을 <strong>Google 음성 인식 및 합성</strong>으로 선택하고 <strong>일본어 음성 데이터</strong>를 설치해 주세요.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default VoiceSelectorCard;
