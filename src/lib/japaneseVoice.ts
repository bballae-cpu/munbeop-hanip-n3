/**
 * 고품질 일본어 원어민 보이스 매칭 & 한자 동음이의어 오독 방지 발음·섀도잉 엔진
 */

export const PREFERRED_JA_VOICE_STORAGE_KEY = 'munbeop-preferred-ja-voice';
export const JA_VOICE_CHANGED_EVENT = 'munbeop-ja-voice-changed';

export type SpeechPreprocessMode = 'kana-priority' | 'natural';

export type JapaneseSpeechPhase =
  | 'idle'
  | 'speaking'
  | 'word'
  | 'pause'
  | 'example'
  | 'shadow-slow'
  | 'shadow-natural';

export interface JapaneseSpeechState {
  isPlaying: boolean;
  phase: JapaneseSpeechPhase;
  rate: number;
  stepIndex?: number;
  totalSteps?: number;
  label?: string;
}

export interface JapaneseVoiceMeta {
  voice: SpeechSynthesisVoice;
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  score: number;
  isPremiumNatural: boolean;
  qualityLabel: string;
}

export interface SpeakAccurateOptions {
  text: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  preferredVoiceURI?: string;
  mode?: SpeechPreprocessMode;
  phase?: JapaneseSpeechPhase;
  label?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error?: unknown) => void;
  onStateChange?: (state: JapaneseSpeechState) => void;
}

const FURIGANA_MARKUP_REGEX = /\[([^\[\]|]+)\|([^\[\]|]+)\]/g;

/**
 * 문맥에 따라 브라우저 기본 TTS가 빈번하게 오독하는 대표 동음이의어/다의 한자 집합.
 * `natural` 모드에서도 이 한자가 포함된 `[漢字|よみ]` 태그가 등장하면 후리가나(`よみ`)를 강제 적용합니다.
 */
const HOMOGRAPH_PRONE_KANJI_REGEX =
  /[間辛今日方中何人上下一日月生行開止通表角訳頃度事物所私家金気風色音目手足口頭顔心体声道場時年世代回分本前後外内横側縁種味匂苦痛楽易難重軽早速遅浅深濃薄太細荒粗空明悪良高安新古長短多少強弱有無出入立見聞言思知来帰食飲切取持待合会違変代替並組重続終始決極定]/;

/**
 * 후리가나 마크업이 없는 순수 텍스트(`ttsText` 등)에서도 오독을 방지하기 위한 문맥 보정 사전.
 */
const PLAIN_TEXT_PRONUNCIATION_FIXES: ReadonlyArray<readonly [RegExp, string]> = [
  [/大人気ない/g, 'おとなげない'],
  [/大人気なく/g, 'おとなげなく'],
  [/大人気なかった/g, 'おとなげなかった'],
  [/大人気だ/g, 'だいにんきだ'],
  [/大人気で/g, 'だいにんきで'],
  [/大人気の/g, 'だいにんきの'],
  [/間に合/g, 'まにあ'],
  [/間違い/g, 'まちがい'],
  [/間違え/g, 'まちがえ'],
  [/この間/g, 'このあいだ'],
  [/その間/g, 'そのあいだ'],
  [/あっという間/g, 'あっというま'],
  [/いつの間にか/g, 'いつのまにか'],
  [/一日中/g, 'いちにちじゅう'],
  [/一年中/g, 'いちねんじゅう'],
  [/一晩中/g, 'ひとばんじゅう'],
  [/世界中/g, 'せかいじゅう'],
  [/日本中/g, 'にほんじゅう'],
  [/体中/g, 'からだじゅう'],
  [/部屋中/g, 'へやじゅう'],
  [/町中/g, 'まちじゅう'],
  [/午前中/g, 'ごぜんちゅう'],
  [/会議中/g, 'かいぎちゅう'],
  [/授業中/g, 'じゅぎょうちゅう'],
  [/工事中/g, 'こうじちゅう'],
  [/準備中/g, 'じゅんびちゅう'],
  [/営業中/g, 'えいぎょうちゅう'],
  [/使用中/g, 'しようちゅう'],
  [/辛い思い/g, 'つらいおもい'],
  [/辛い経験/g, 'つらいけいけん'],
  [/辛い気持ち/g, 'つらいきもち'],
  [/辛口/g, 'からくち']
];

interface VoiceWeightRule {
  pattern: RegExp;
  weight: number;
  premium: boolean;
}

const VOICE_WEIGHT_RULES: readonly VoiceWeightRule[] = [
  // Microsoft Edge / Windows 11 Neural Natural Voices (최상급 원어민 억양)
  { pattern: /nanami.*natural|natural.*nanami/i, weight: 130, premium: true },
  { pattern: /keita.*natural|natural.*keita/i, weight: 126, premium: true },
  { pattern: /nanami/i, weight: 118, premium: true },
  { pattern: /keita/i, weight: 115, premium: true },
  { pattern: /online\s*\(natural\)|natural|neural/i, weight: 110, premium: true },

  // Chrome / Android Google Native Voices
  { pattern: /google\s*日本語|google\s*japanese/i, weight: 104, premium: true },

  // Apple macOS / iOS Enhanced & Siri Native Voices
  { pattern: /kyoko.*(premium|enhanced)|siri/i, weight: 102, premium: true },
  { pattern: /otoya.*(premium|enhanced)/i, weight: 100, premium: true },
  { pattern: /o-ren/i, weight: 96, premium: true },
  { pattern: /kyoko/i, weight: 94, premium: true },
  { pattern: /otoya/i, weight: 92, premium: true },
  { pattern: /hattori/i, weight: 88, premium: true },

  // Windows Standard Native Desktop Voices
  { pattern: /haruka/i, weight: 82, premium: true },
  { pattern: /ichiro/i, weight: 80, premium: true },
  { pattern: /ayumi/i, weight: 78, premium: true },
  { pattern: /sayaka/i, weight: 76, premium: true }
];

/**
 * Web Speech API 지원 여부를 확인합니다.
 */
export function isJapaneseSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * 일본어 언어 코드(`ja`, `ja-JP`, `ja_JP` 등) 여부를 확인합니다.
 */
export function isJapaneseLangTag(lang: string | undefined | null): boolean {
  if (!lang) return false;
  const normalized = lang.trim().toLowerCase().replace(/_/g, '-');
  return normalized === 'ja' || normalized === 'ja-jp' || normalized.startsWith('ja-');
}

/**
 * localStorage에 저장된 선호 일본어 보이스 URI를 읽어옵니다.
 */
export function getPreferredJapaneseVoiceURI(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const saved = window.localStorage.getItem(PREFERRED_JA_VOICE_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * 사용자가 선택한 선호 일본어 보이스 URI를 localStorage에 저장하고 동기화 이벤트를 발생시킵니다.
 * `null` 또는 빈 문자열을 전달하면 자동 추천 모드로 초기화됩니다.
 */
export function setPreferredJapaneseVoiceURI(voiceURI: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = voiceURI?.trim() ?? '';
    if (trimmed) {
      window.localStorage.setItem(PREFERRED_JA_VOICE_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(PREFERRED_JA_VOICE_STORAGE_KEY);
    }
    window.dispatchEvent(
      new CustomEvent(JA_VOICE_CHANGED_EVENT, {
        detail: { voiceURI: trimmed || undefined }
      })
    );
  } catch {
    // 스토리지 접근 제한 환경 무시
  }
}

/**
 * 개별 일본어 보이스의 자연스러움 우선순위 점수와 메타데이터를 계산합니다.
 */
export function evaluateJapaneseVoice(voice: SpeechSynthesisVoice): JapaneseVoiceMeta {
  const combinedLabel = `${voice.name} ${voice.voiceURI}`;
  let score = 0;
  let isPremiumNatural = false;

  const normalizedLang = (voice.lang || '').trim().toLowerCase().replace(/_/g, '-');
  if (normalizedLang === 'ja-jp') {
    score += 15;
  } else if (normalizedLang.startsWith('ja')) {
    score += 8;
  }

  for (const rule of VOICE_WEIGHT_RULES) {
    if (rule.pattern.test(combinedLabel)) {
      score += rule.weight;
      if (rule.premium) {
        isPremiumNatural = true;
      }
      break;
    }
  }

  if (/enhanced|premium/i.test(combinedLabel)) {
    score += 12;
    isPremiumNatural = true;
  }

  if (/compact|espeak/i.test(combinedLabel)) {
    score -= 35;
  }

  const qualityLabel =
    score >= 115
      ? '추천·초자연음'
      : isPremiumNatural
      ? '추천·자연음'
      : '표준 일본어';

  return {
    voice,
    voiceURI: voice.voiceURI,
    name: voice.name,
    lang: voice.lang,
    localService: voice.localService,
    score,
    isPremiumNatural,
    qualityLabel
  };
}

let voicesWarmupBound = false;
const voiceSubscribers = new Set<(voices: JapaneseVoiceMeta[]) => void>();

function notifyVoiceSubscribers(): void {
  const ranked = getRankedJapaneseVoiceMetas();
  voiceSubscribers.forEach((cb) => {
    try {
      cb(ranked);
    } catch {
      // 개별 리스너 오류 격리
    }
  });
}

function bindVoicesChangedOnce(): void {
  if (voicesWarmupBound || !isJapaneseSpeechSupported()) return;
  voicesWarmupBound = true;

  const synth = window.speechSynthesis;
  try {
    // 초기 호출로 브라우저의 비동기 보이스 목록 로드를 트리거
    synth.getVoices();
  } catch {
    // ignore
  }

  const handler = () => {
    notifyVoiceSubscribers();
  };

  if (typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', handler);
  } else {
    synth.onvoiceschanged = handler;
  }
}

/**
 * `onvoiceschanged` 비동기 로딩을 구독합니다. 언마운트 시 해제 함수를 호출하세요.
 */
export function subscribeJapaneseVoices(
  listener: (voices: JapaneseVoiceMeta[]) => void
): () => void {
  bindVoicesChangedOnce();
  voiceSubscribers.add(listener);
  listener(getRankedJapaneseVoiceMetas());

  return () => {
    voiceSubscribers.delete(listener);
  };
}

/**
 * 비동기로 로드되는 브라우저 보이스 목록이 준비될 때까지 대기합니다.
 */
export function waitForJapaneseVoices(timeoutMs: number = 900): Promise<SpeechSynthesisVoice[]> {
  if (!isJapaneseSpeechSupported()) {
    return Promise.resolve([]);
  }
  bindVoicesChangedOnce();

  const immediate = getJapaneseVoices();
  if (immediate.length > 0) {
    return Promise.resolve(immediate);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timerId: number | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      unsubscribe();
      resolve(getJapaneseVoices());
    };

    const unsubscribe = subscribeJapaneseVoices((metas) => {
      if (metas.length > 0) {
        finish();
      }
    });

    timerId = window.setTimeout(finish, timeoutMs);
  });
}

/**
 * 사용 가능한 일본어(`ja`, `ja-JP`, `ja_JP`) 보이스 메타데이터 목록을 품질 점수순으로 반환합니다.
 */
export function getRankedJapaneseVoiceMetas(): JapaneseVoiceMeta[] {
  if (!isJapaneseSpeechSupported()) {
    return [];
  }
  bindVoicesChangedOnce();

  let rawVoices: SpeechSynthesisVoice[] = [];
  try {
    rawVoices = window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }

  const seen = new Set<string>();
  const metas: JapaneseVoiceMeta[] = [];

  for (const voice of rawVoices) {
    if (!isJapaneseLangTag(voice.lang)) continue;
    const key = `${voice.voiceURI}::${voice.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    metas.push(evaluateJapaneseVoice(voice));
  }

  metas.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name, 'ja');
  });

  return metas;
}

/**
 * 사용 가능한 일본어(`ja`, `ja-JP`, `ja_JP`) `SpeechSynthesisVoice` 목록을 고품질 우선순위로 반환합니다.
 */
export function getJapaneseVoices(): SpeechSynthesisVoice[] {
  return getRankedJapaneseVoiceMetas().map((m) => m.voice);
}

/**
 * 사용자 선호 보이스(`preferredVoiceURI` 또는 localStorage `'munbeop-preferred-ja-voice'`)를 최우선으로 찾고,
 * 없을 경우 가장 자연스러운 고품질 원어민 일본어 보이스를 자동 선택합니다.
 */
export function pickBestJapaneseVoice(
  preferredVoiceURI?: string
): SpeechSynthesisVoice | undefined {
  const metas = getRankedJapaneseVoiceMetas();
  if (metas.length === 0) {
    return undefined;
  }

  const targetURI = preferredVoiceURI?.trim() || getPreferredJapaneseVoiceURI();
  if (targetURI) {
    const exactMatch = metas.find(
      (m) => m.voiceURI === targetURI || m.name === targetURI
    );
    if (exactMatch) {
      return exactMatch.voice;
    }
  }

  return metas[0].voice;
}

/**
 * 일본어 한자 동음이의어 오독 방지 및 빈칸(`___`) 자연 휴지 전처리기.
 *
 * - 빈칸(`___`, `＿＿＿`, `〇〇` 등)을 "언더스코어"로 읽지 않도록 짧은 휴지(`、　、`)로 치환
 * - `[漢字|かんじ]` 후리가나 마크업의 정확한 읽기를 반영해 동음이의어
 *   (`[間|ま]` vs `[間|あいだ]`, `[辛|つら]い` vs `[辛|から]い`, `[大人気|おとなげ]` vs `[大人気|だいにんき]`,
 *    `[今日|きょう]`, `[方|かた]`, `[中|ちゅう]` vs `[中|じゅう]` 등) 오독을 100% 차단
 * - 물결표(`~`, `〜`, `～`) 등 발음에 불필요한 기호 정리
 */
export function buildAccurateSpeechText(
  markupOrText: string,
  mode: SpeechPreprocessMode = 'kana-priority'
): string {
  if (!markupOrText) {
    return '';
  }

  let processed = markupOrText;

  // 1. 괄호로 감싼 빈칸이나 연속 언더스코어(`___`, `＿＿＿`) 및 빈칸 기호를 자연스러운 짧은 휴지(`、　、`)로 치환
  processed = processed
    .replace(/[\(\[（［]\s*(?:_{2,}|＿{2,}|〇{2,}|○{2,})\s*[\)\]）］]/g, '、　、')
    .replace(/(?:_{2,}|＿{2,}|〇{2,}|○{2,})/g, '、　、');

  // 2. `[漢字|よみ]` 후리가나 마크업을 정확한 발음으로 변환
  processed = processed.replace(
    FURIGANA_MARKUP_REGEX,
    (_full, surfaceRaw: string, readingRaw: string) => {
      const surface = surfaceRaw.trim();
      const reading = readingRaw.trim();

      if (!reading) {
        return surface;
      }

      if (mode === 'kana-priority') {
        // 후리가나 읽기를 직접 사용하여 동음이의어 한자 오독을 원천 차단
        return reading;
      }

      // `natural` 모드: 오독 위험이 있는 동음이의어/다의 한자이거나 단일 한자어면 후리가나 강제 적용
      if (surface.length <= 1 || HOMOGRAPH_PRONE_KANJI_REGEX.test(surface)) {
        return reading;
      }

      return surface;
    }
  );

  // 3. 마크업이 없던 일반 텍스트 구간에 대해서도 대표 동음이의어 문맥 보정 적용
  for (const [pattern, replacement] of PLAIN_TEXT_PRONUNCIATION_FIXES) {
    processed = processed.replace(pattern, replacement);
  }

  // 4. 문법 표기용 물결표(`~`, `〜`, `～`) 및 불필요 장식 기호 정리
  processed = processed
    .replace(/[~〜～]+/g, '')
    .replace(/[／/]/g, '、')
    .replace(/[・]+/g, '、')
    .replace(/[★☆※◆◇■□▶▷→⇒]+/g, ' ')
    .replace(/[_＿]/g, ' ');

  // 5. 중복 구두점 정리 (`、　、` 휴지 패턴은 유지하되 과도한 연속 쉼표만 정돈)
  processed = processed
    .replace(/、\s*、\s*、+/g, '、　、')
    .replace(/^[\s、。]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return processed;
}

/**
 * Chrome / Android의 긴 문장 TTS 멈춤(~15초 freeze) 현상을 방지하기 위해
 * 긴 일본어 텍스트를 문장 부호(`。`, `！`, `？`) 단위로 안전하게 분할합니다.
 */
function splitIntoSafeChunks(speechText: string, maxChunkLength: number = 85): string[] {
  const trimmed = speechText.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChunkLength) {
    return [trimmed];
  }

  const rawSentences = trimmed
    .split(/(?<=[。！？!?])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxChunkLength) {
      chunks.push(sentence);
    } else {
      // 한 문장이 매우 길면 독점(`、`) 기준으로 추가 분할
      const subParts = sentence.split(/(?<=、)\s*/).filter(Boolean);
      let buffer = '';
      for (const part of subParts) {
        if ((buffer + part).length > maxChunkLength && buffer) {
          chunks.push(buffer.trim());
          buffer = part;
        } else {
          buffer += part;
        }
      }
      if (buffer.trim()) {
        chunks.push(buffer.trim());
      }
    }
  }

  return chunks.length > 0 ? chunks : [trimmed];
}

// ============================================================================
// 전역 발화 세션 컨트롤러 (연속 클릭 cancel() 레이스 컨디션 & GC 버그 방지)
// ============================================================================

let activeSessionId = 0;
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let activeTimers: number[] = [];
let activeStateCallback: ((state: JapaneseSpeechState) => void) | undefined;

function registerTimer(id: number): number {
  activeTimers.push(id);
  return id;
}

function clearAllActiveTimers(): void {
  for (const id of activeTimers) {
    window.clearTimeout(id);
    window.clearInterval(id);
  }
  activeTimers = [];
}

function resetPreviousSessionState(): void {
  clearAllActiveTimers();
  activeUtteranceRef = null;

  if (activeStateCallback) {
    const prevCb = activeStateCallback;
    activeStateCallback = undefined;
    try {
      prevCb({
        isPlaying: false,
        phase: 'idle',
        rate: 1.0
      });
    } catch {
      // ignore
    }
  }
}

/**
 * 현재 진행 중인 모든 일본어 발화 및 대기 중인 연속 큐(단어+예문, 섀도잉 루프)를 즉시 중단합니다.
 */
export function cancelJapaneseSpeech(): void {
  activeSessionId += 1;
  resetPreviousSessionState();

  if (!isJapaneseSpeechSupported()) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    // 모바일 WebView 예외 무시
  }
}

function waitPauseWithSession(sessionId: number, ms: number): Promise<boolean> {
  if (sessionId !== activeSessionId) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const timer = registerTimer(
      window.setTimeout(() => {
        resolve(sessionId === activeSessionId);
      }, ms)
    );
    void timer;
  });
}

interface LowLevelUtterParams {
  sessionId: number;
  speechText: string;
  rate: number;
  pitch: number;
  volume: number;
  voice?: SpeechSynthesisVoice;
  onChunkStart?: () => void;
}

/**
 * 단일 전처리 완료 문자열을 안전하게 발화하고 종료될 때까지 대기합니다.
 * - Chromium GC로 인해 `onend`가 누락되는 버그 방지를 위해 모듈 전역 참조(`activeUtteranceRef`) 유지
 * - 데스크톱 Chrome 15초 멈춤 방지용 주기적 resume 워치독 및 최대 시간 세이프가드 포함
 */
async function utterCleanTextForSession(params: LowLevelUtterParams): Promise<boolean> {
  const { sessionId, speechText, rate, pitch, volume, voice, onChunkStart } = params;

  if (!isJapaneseSpeechSupported() || sessionId !== activeSessionId) {
    return false;
  }

  const chunks = splitIntoSafeChunks(speechText);
  if (chunks.length === 0) {
    return false;
  }

  const clampedRate = Math.min(2.0, Math.max(0.5, rate));
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  for (let i = 0; i < chunks.length; i++) {
    if (sessionId !== activeSessionId) {
      return false;
    }

    const chunk = chunks[i];
    const completed = await new Promise<boolean>((resolve) => {
      if (sessionId !== activeSessionId) {
        resolve(false);
        return;
      }

      let settled = false;
      let watchdogTimer: number | null = null;
      let keepAliveTimer: number | null = null;

      const cleanupLocalTimers = () => {
        if (watchdogTimer !== null) {
          window.clearTimeout(watchdogTimer);
          watchdogTimer = null;
        }
        if (keepAliveTimer !== null) {
          window.clearInterval(keepAliveTimer);
          keepAliveTimer = null;
        }
      };

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        cleanupLocalTimers();
        if (activeUtteranceRef === utterance) {
          activeUtteranceRef = null;
        }
        resolve(ok && sessionId === activeSessionId);
      };

      const utterance = new window.SpeechSynthesisUtterance(chunk);
      activeUtteranceRef = utterance;

      utterance.lang = voice?.lang || 'ja-JP';
      utterance.rate = clampedRate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onstart = () => {
        if (sessionId !== activeSessionId) {
          finish(false);
          return;
        }
        if (i === 0) {
          onChunkStart?.();
        }
      };

      utterance.onend = () => {
        finish(true);
      };

      utterance.onerror = (ev) => {
        // cancel/interrupted는 세션 교체에 의한 정상 중단일 수 있음
        const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
        if (errCode === 'canceled' || errCode === 'interrupted') {
          finish(false);
          return;
        }
        finish(false);
      };

      // Chrome 데스크톱 긴 발화 멈춤 방지 (Android에서는 pause/resume이 끊김을 유발하므로 제외)
      if (!isAndroid) {
        keepAliveTimer = registerTimer(
          window.setInterval(() => {
            if (sessionId !== activeSessionId) {
              finish(false);
              return;
            }
            try {
              if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
              }
            } catch {
              // ignore
            }
          }, 5000)
        );
      }

      // 모바일 브라우저에서 onend 이벤트가 드물게 유실될 때를 대비한 안전 타임아웃
      const estimatedDurationMs = Math.max(
        3500,
        Math.ceil((chunk.length * 260) / clampedRate) + 2200
      );
      watchdogTimer = registerTimer(
        window.setTimeout(() => {
          finish(true);
        }, estimatedDurationMs)
      );

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);
      } catch {
        finish(false);
      }
    });

    if (!completed) {
      return false;
    }
  }

  return sessionId === activeSessionId;
}

/**
 * 이전 발화를 안전하게 `cancel()`하고, Chrome/Android의 `cancel()` 직후 `speak()` 유실 레이스 컨디션을
 * 회피하기 위한 짧은 안정화 틱을 확보한 뒤 새 세션 ID를 반환합니다.
 */
async function beginNewSpeechSession(
  onStateChange?: (state: JapaneseSpeechState) => void
): Promise<number> {
  activeSessionId += 1;
  const sessionId = activeSessionId;

  resetPreviousSessionState();
  activeStateCallback = onStateChange;

  if (!isJapaneseSpeechSupported()) {
    return sessionId;
  }

  let wasBusy = false;
  try {
    wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  // 이전 발화가 진행 중이었거나 보이스가 아직 로드되지 않았을 때 레이스 컨디션 방지
  await waitForJapaneseVoices(400);
  if (wasBusy) {
    await waitPauseWithSession(sessionId, 55);
  } else {
    await waitPauseWithSession(sessionId, 15);
  }

  return sessionId;
}

/**
 * 한자 오독 방지 전처리 및 최고 품질 원어민 보이스를 적용하여 단일 일본어 문장/단어를 정확히 발화합니다.
 */
export async function speakAccurateJapanese(
  optionsOrText: SpeakAccurateOptions | string
): Promise<void> {
  const options: SpeakAccurateOptions =
    typeof optionsOrText === 'string' ? { text: optionsOrText } : optionsOrText;

  const {
    text,
    rate = 1.0,
    pitch = 1.0,
    volume = 1.0,
    preferredVoiceURI,
    mode = 'kana-priority',
    phase = 'speaking',
    label,
    onStart,
    onEnd,
    onError,
    onStateChange
  } = options;

  if (!isJapaneseSpeechSupported()) {
    onError?.(new Error('TTS_NOT_SUPPORTED'));
    onStateChange?.({ isPlaying: false, phase: 'idle', rate });
    onEnd?.();
    return;
  }

  const speechText = buildAccurateSpeechText(text, mode);
  if (!speechText) {
    onStateChange?.({ isPlaying: false, phase: 'idle', rate });
    onEnd?.();
    return;
  }

  const sessionId = await beginNewSpeechSession(onStateChange);
  if (sessionId !== activeSessionId) {
    return;
  }

  const voice = pickBestJapaneseVoice(preferredVoiceURI);

  onStateChange?.({
    isPlaying: true,
    phase,
    rate,
    stepIndex: 1,
    totalSteps: 1,
    label: label ?? `재생 중 (${rate}x)`
  });

  const ok = await utterCleanTextForSession({
    sessionId,
    speechText,
    rate,
    pitch,
    volume,
    voice,
    onChunkStart: onStart
  });

  if (sessionId === activeSessionId) {
    activeStateCallback = undefined;
    clearAllActiveTimers();
    onStateChange?.({
      isPlaying: false,
      phase: 'idle',
      rate
    });
    if (ok) {
      onEnd?.();
    }
  }
}

/**
 * 단어 학습 전용 연속 발화:
 * 1) 단어를 정확한 히라가나 읽기로 먼저 또렷하게 발화
 * 2) 450ms 자연스러운 휴지
 * 3) 예문 전체를 원어민 억양과 오독 방지 전처리로 이어서 발화
 */
export async function speakWordThenExample(
  wordReading: string,
  wordText: string,
  exampleMarkup: string,
  rate: number = 1.0,
  onStateChange?: (state: JapaneseSpeechState) => void
): Promise<void> {
  if (!isJapaneseSpeechSupported()) {
    onStateChange?.({ isPlaying: false, phase: 'idle', rate });
    return;
  }

  const cleanWord = buildAccurateSpeechText(
    wordReading?.trim() ? wordReading.trim() : wordText,
    'kana-priority'
  );
  const cleanExample = buildAccurateSpeechText(exampleMarkup, 'kana-priority');

  if (!cleanWord && !cleanExample) {
    onStateChange?.({ isPlaying: false, phase: 'idle', rate });
    return;
  }

  const sessionId = await beginNewSpeechSession(onStateChange);
  if (sessionId !== activeSessionId) {
    return;
  }

  const voice = pickBestJapaneseVoice();

  // 1단계: 단어 발화
  if (cleanWord) {
    onStateChange?.({
      isPlaying: true,
      phase: 'word',
      rate,
      stepIndex: 1,
      totalSteps: cleanExample ? 2 : 1,
      label: '단어 발음 중'
    });

    const wordOk = await utterCleanTextForSession({
      sessionId,
      speechText: cleanWord,
      rate,
      pitch: 1.0,
      volume: 1.0,
      voice
    });

    if (!wordOk || sessionId !== activeSessionId) {
      return;
    }
  }

  // 450ms 휴지 후 2단계: 예문 이어듣기
  if (cleanWord && cleanExample) {
    onStateChange?.({
      isPlaying: true,
      phase: 'pause',
      rate,
      stepIndex: 1,
      totalSteps: 2,
      label: '예문 준비 중...'
    });

    const pauseOk = await waitPauseWithSession(sessionId, 450);
    if (!pauseOk || sessionId !== activeSessionId) {
      return;
    }
  }

  if (cleanExample) {
    onStateChange?.({
      isPlaying: true,
      phase: 'example',
      rate,
      stepIndex: cleanWord ? 2 : 1,
      totalSteps: cleanWord ? 2 : 1,
      label: `예문 이어듣는 중 (${rate}x)`
    });

    await utterCleanTextForSession({
      sessionId,
      speechText: cleanExample,
      rate,
      pitch: 1.0,
      volume: 1.0,
      voice
    });
  }

  if (sessionId === activeSessionId) {
    activeStateCallback = undefined;
    clearAllActiveTimers();
    onStateChange?.({
      isPlaying: false,
      phase: 'idle',
      rate
    });
  }
}

/**
 * 2회 연속 섀도잉 훈련 루프:
 * - 1회차: `0.8x` 느린 속도로 발음 하나하나 또렷하게 청취·따라 읽기
 * - 600ms 휴지
 * - 2회차: `1.0x` 원어민 자연 속도로 실전 리듬 체화
 */
export async function speakShadowingLoop(
  exampleMarkup: string,
  onStateChange?: (state: JapaneseSpeechState) => void
): Promise<void> {
  if (!isJapaneseSpeechSupported()) {
    onStateChange?.({ isPlaying: false, phase: 'idle', rate: 1.0 });
    return;
  }

  const cleanExample = buildAccurateSpeechText(exampleMarkup, 'kana-priority');
  if (!cleanExample) {
    onStateChange?.({ isPlaying: false, phase: 'idle', rate: 1.0 });
    return;
  }

  const sessionId = await beginNewSpeechSession(onStateChange);
  if (sessionId !== activeSessionId) {
    return;
  }

  const voice = pickBestJapaneseVoice();

  // 1회차: 0.8x 느린 섀도잉
  onStateChange?.({
    isPlaying: true,
    phase: 'shadow-slow',
    rate: 0.8,
    stepIndex: 1,
    totalSteps: 2,
    label: '1/2 느린 섀도잉 (0.8x)'
  });

  const firstOk = await utterCleanTextForSession({
    sessionId,
    speechText: cleanExample,
    rate: 0.8,
    pitch: 1.0,
    volume: 1.0,
    voice
  });

  if (!firstOk || sessionId !== activeSessionId) {
    return;
  }

  // 600ms 호흡 휴지
  onStateChange?.({
    isPlaying: true,
    phase: 'pause',
    rate: 1.0,
    stepIndex: 1,
    totalSteps: 2,
    label: '호흡 가다듬기...'
  });

  const pauseOk = await waitPauseWithSession(sessionId, 600);
  if (!pauseOk || sessionId !== activeSessionId) {
    return;
  }

  // 2회차: 1.0x 원어민 자연 속도
  onStateChange?.({
    isPlaying: true,
    phase: 'shadow-natural',
    rate: 1.0,
    stepIndex: 2,
    totalSteps: 2,
    label: '2/2 원어민 속도 (1.0x)'
  });

  await utterCleanTextForSession({
    sessionId,
    speechText: cleanExample,
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0,
    voice
  });

  if (sessionId === activeSessionId) {
    activeStateCallback = undefined;
    clearAllActiveTimers();
    onStateChange?.({
      isPlaying: false,
      phase: 'idle',
      rate: 1.0
    });
  }
}
