import React, { useCallback, useEffect, useState } from 'react';

export type JapaneseFontScale = 'normal' | 'large' | 'xlarge';

export type CharPhoneticKind = 'dakuten' | 'handakuten' | 'kanji' | 'plain';

export interface ReadabilityPrefs {
  fontScale: JapaneseFontScale;
  colorizeDakuten: boolean;
  enlargeKanjiRatio: boolean;
}

export interface RenderJapaneseTextOptions {
  colorizeDakuten?: boolean;
  enlargeKanji?: boolean;
  keyPrefix?: string;
}

export const READABILITY_STORAGE_KEY = 'munbeop-readability-prefs';
export const READABILITY_CHANGE_EVENT = 'munbeop-readability-prefs-change';

export const FONT_SCALE_VALUES: Record<JapaneseFontScale, number> = {
  normal: 1,
  large: 1.14,
  xlarge: 1.28
};

export const DEFAULT_READABILITY_PREFS: ReadabilityPrefs = {
  fontScale: 'large',
  colorizeDakuten: true,
  enlargeKanjiRatio: true
};

// 탁음(濁点 ゛): 히라가나 + 가타카나 + 단독/결합 탁점
const DAKUTEN_CHARS = new Set<string>([
  // Hiragana dakuten
  'が', 'ぎ', 'ぐ', 'げ', 'ご',
  'ざ', 'じ', 'ず', 'ぜ', 'ぞ',
  'だ', 'ぢ', 'づ', 'で', 'ど',
  'ば', 'び', 'ぶ', 'べ', 'ぼ',
  'ゔ',
  // Katakana dakuten
  'ガ', 'ギ', 'グ', 'ゲ', 'ゴ',
  'ザ', 'ジ', 'ズ', 'ゼ', 'ゾ',
  'ダ', 'ヂ', 'ヅ', 'デ', 'ド',
  'バ', 'ビ', 'ブ', 'ベ', 'ボ',
  'ヴ', 'ヷ', 'ヸ', 'ヹ', 'ヺ',
  // Standalone / combining dakuten marks
  '゛', '\u3099', 'ﾞ', '\uFF9E'
]);

// 반탁음(半濁点 ゜): 히라가나 + 가타카나 + 단독/결합 반탁점
const HANDAKUTEN_CHARS = new Set<string>([
  // Hiragana handakuten
  'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ',
  // Katakana handakuten
  'パ', 'ピ', 'プ', 'ペ', 'ポ',
  // Standalone / combining handakuten marks
  '゜', '\u309A', 'ﾟ', '\uFF9F'
]);

// CJK Unified Ideographs (한자 판별 정규식)
const KANJI_CHAR_REGEX = /^[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]$/;

// 결합 탁점(\u3099, \uFF9E) 및 결합 반탁점(\u309A, \uFF9F) 감지용
const COMBINING_DAKUTEN_MARKS = new Set<string>(['\u3099', '\uFF9E']);
const COMBINING_HANDAKUTEN_MARKS = new Set<string>(['\u309A', '\uFF9F']);

export const DAKUTEN_CLASS_NAME =
  'jp-dakuten-char text-sky-600 dark:text-sky-300 font-semibold';

export const HANDAKUTEN_CLASS_NAME =
  'jp-handakuten-char text-rose-600 dark:text-rose-300 font-bold bg-rose-500/10 dark:bg-rose-400/15 rounded px-[1.5px]';

export const KANJI_RATIO_CLASS_NAME =
  'jp-kanji-char text-[1.22em] font-medium tracking-[0.03em] leading-none';

/**
 * Splits a string into grapheme-like clusters so NFD combining voiced marks
 * (e.g., 'か' + '\u3099' or 'は' + '\u309A') stay attached to their base kana.
 */
export function splitJapaneseClusters(text: string): string[] {
  if (!text) return [];
  const codePoints = Array.from(text);
  const clusters: string[] = [];

  for (let i = 0; i < codePoints.length; i += 1) {
    let current = codePoints[i];
    while (
      i + 1 < codePoints.length &&
      (COMBINING_DAKUTEN_MARKS.has(codePoints[i + 1]) ||
        COMBINING_HANDAKUTEN_MARKS.has(codePoints[i + 1]))
    ) {
      current += codePoints[i + 1];
      i += 1;
    }
    clusters.push(current);
  }

  return clusters;
}

export function isHandakutenChar(cluster: string): boolean {
  if (!cluster) return false;
  if (HANDAKUTEN_CHARS.has(cluster)) return true;
  if (cluster.length > 1) {
    for (const ch of cluster) {
      if (COMBINING_HANDAKUTEN_MARKS.has(ch)) return true;
    }
    const normalized = cluster.normalize('NFC');
    if (HANDAKUTEN_CHARS.has(normalized)) return true;
  }
  return false;
}

export function isDakutenChar(cluster: string): boolean {
  if (!cluster) return false;
  if (DAKUTEN_CHARS.has(cluster)) return true;
  if (cluster.length > 1) {
    for (const ch of cluster) {
      if (COMBINING_DAKUTEN_MARKS.has(ch)) return true;
    }
    const normalized = cluster.normalize('NFC');
    if (DAKUTEN_CHARS.has(normalized)) return true;
  }
  return false;
}

export function isKanjiChar(cluster: string): boolean {
  if (!cluster) return false;
  return KANJI_CHAR_REGEX.test(cluster);
}

export function classifyJapaneseCluster(
  cluster: string,
  colorizeDakuten = true,
  enlargeKanji = true
): CharPhoneticKind {
  if (colorizeDakuten) {
    if (isHandakutenChar(cluster)) return 'handakuten';
    if (isDakutenChar(cluster)) return 'dakuten';
  }
  if (enlargeKanji && isKanjiChar(cluster)) {
    return 'kanji';
  }
  return 'plain';
}

// In-memory cache synchronized with localStorage for fast reads
let cachedPrefs: ReadabilityPrefs | null = null;

function sanitizePrefs(raw: unknown): ReadabilityPrefs {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_READABILITY_PREFS };
  }
  const obj = raw as Partial<ReadabilityPrefs>;
  const fontScale: JapaneseFontScale =
    obj.fontScale === 'normal' || obj.fontScale === 'large' || obj.fontScale === 'xlarge'
      ? obj.fontScale
      : DEFAULT_READABILITY_PREFS.fontScale;

  const colorizeDakuten =
    typeof obj.colorizeDakuten === 'boolean'
      ? obj.colorizeDakuten
      : DEFAULT_READABILITY_PREFS.colorizeDakuten;

  const enlargeKanjiRatio =
    typeof obj.enlargeKanjiRatio === 'boolean'
      ? obj.enlargeKanjiRatio
      : DEFAULT_READABILITY_PREFS.enlargeKanjiRatio;

  return {
    fontScale,
    colorizeDakuten,
    enlargeKanjiRatio
  };
}

export function applyReadabilityPrefsToDom(prefs: ReadabilityPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const scaleNumber = FONT_SCALE_VALUES[prefs.fontScale] ?? FONT_SCALE_VALUES.large;

  root.dataset.jpScale = prefs.fontScale;
  root.dataset.jpDakuten = prefs.colorizeDakuten ? 'on' : 'off';
  root.dataset.jpKanji = prefs.enlargeKanjiRatio ? 'on' : 'off';
  root.style.setProperty('--jp-font-scale', String(scaleNumber));
}

export function getReadabilityPrefs(): ReadabilityPrefs {
  if (cachedPrefs) {
    return cachedPrefs;
  }
  if (typeof window === 'undefined') {
    return { ...DEFAULT_READABILITY_PREFS };
  }
  try {
    const stored = window.localStorage.getItem(READABILITY_STORAGE_KEY);
    if (!stored) {
      cachedPrefs = { ...DEFAULT_READABILITY_PREFS };
      return cachedPrefs;
    }
    cachedPrefs = sanitizePrefs(JSON.parse(stored));
    return cachedPrefs;
  } catch {
    cachedPrefs = { ...DEFAULT_READABILITY_PREFS };
    return cachedPrefs;
  }
}

export function setReadabilityPrefs(patch: Partial<ReadabilityPrefs>): ReadabilityPrefs {
  const current = getReadabilityPrefs();
  const next = sanitizePrefs({ ...current, ...patch });
  cachedPrefs = next;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(READABILITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in private mode
    }
    applyReadabilityPrefsToDom(next);
    window.dispatchEvent(
      new CustomEvent<ReadabilityPrefs>(READABILITY_CHANGE_EVENT, {
        detail: next
      })
    );
  }

  return next;
}

// Immediately apply persisted (or default 'large') prefs on module load
if (typeof document !== 'undefined') {
  applyReadabilityPrefsToDom(getReadabilityPrefs());
}

/**
 * Renders Japanese text with:
 * 1) Dakuten (゛) highlighted in sky-blue (`text-sky-600 dark:text-sky-300 font-semibold`)
 * 2) Handakuten (゜) highlighted in rose-coral with a subtle pill tint
 *    (`text-rose-600 dark:text-rose-300 font-bold bg-rose-500/10 dark:bg-rose-400/15 rounded px-[1.5px]`)
 * 3) CJK Kanji characters enlarged to 1.22em (`jp-kanji-char`) for presbyopia stroke clarity
 */
export function renderColoredJapaneseText(
  text: string,
  options?: RenderJapaneseTextOptions
): React.ReactNode {
  if (!text) return text;

  const activePrefs = getReadabilityPrefs();
  const colorizeDakuten = options?.colorizeDakuten ?? activePrefs.colorizeDakuten;
  const enlargeKanji = options?.enlargeKanji ?? activePrefs.enlargeKanjiRatio;
  const keyPrefix = options?.keyPrefix ?? 'jp';

  if (!colorizeDakuten && !enlargeKanji) {
    return text;
  }

  const clusters = splitJapaneseClusters(text);
  if (clusters.length === 0) return text;

  interface StyledRun {
    kind: CharPhoneticKind;
    value: string;
  }

  const runs: StyledRun[] = [];
  for (const cluster of clusters) {
    const kind = classifyJapaneseCluster(cluster, colorizeDakuten, enlargeKanji);
    const prev = runs[runs.length - 1];
    // Merge consecutive plain, kanji, or dakuten runs; keep handakuten pills per-character so each ゜ character pops clearly
    if (prev && prev.kind === kind && kind !== 'handakuten') {
      prev.value += cluster;
    } else {
      runs.push({ kind, value: cluster });
    }
  }

  if (runs.length === 1 && runs[0].kind === 'plain') {
    return text;
  }

  return runs.map((run, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (run.kind) {
      case 'dakuten':
        return (
          <span key={key} className={DAKUTEN_CLASS_NAME}>
            {run.value}
          </span>
        );
      case 'handakuten':
        return (
          <span key={key} className={HANDAKUTEN_CLASS_NAME}>
            {run.value}
          </span>
        );
      case 'kanji':
        return (
          <span key={key} className={KANJI_RATIO_CLASS_NAME}>
            {run.value}
          </span>
        );
      default:
        return <React.Fragment key={key}>{run.value}</React.Fragment>;
    }
  });
}

export function useReadabilityPrefs() {
  const [prefs, setPrefsState] = useState<ReadabilityPrefs>(() => getReadabilityPrefs());

  useEffect(() => {
    applyReadabilityPrefsToDom(prefs);
  }, [prefs]);

  useEffect(() => {
    const handleCustomChange = (event: Event) => {
      const customEvent = event as CustomEvent<ReadabilityPrefs>;
      if (customEvent.detail) {
        cachedPrefs = sanitizePrefs(customEvent.detail);
        setPrefsState(cachedPrefs);
      } else {
        setPrefsState(getReadabilityPrefs());
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === READABILITY_STORAGE_KEY) {
        cachedPrefs = null;
        const refreshed = getReadabilityPrefs();
        applyReadabilityPrefsToDom(refreshed);
        setPrefsState(refreshed);
      }
    };

    window.addEventListener(READABILITY_CHANGE_EVENT, handleCustomChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener(READABILITY_CHANGE_EVENT, handleCustomChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<ReadabilityPrefs>) => {
    const next = setReadabilityPrefs(patch);
    setPrefsState(next);
  }, []);

  const setFontScale = useCallback((fontScale: JapaneseFontScale) => {
    const next = setReadabilityPrefs({ fontScale });
    setPrefsState(next);
  }, []);

  const toggleColorizeDakuten = useCallback(() => {
    const current = getReadabilityPrefs();
    const next = setReadabilityPrefs({ colorizeDakuten: !current.colorizeDakuten });
    setPrefsState(next);
  }, []);

  const toggleEnlargeKanjiRatio = useCallback(() => {
    const current = getReadabilityPrefs();
    const next = setReadabilityPrefs({ enlargeKanjiRatio: !current.enlargeKanjiRatio });
    setPrefsState(next);
  }, []);

  const resetPrefs = useCallback(() => {
    const next = setReadabilityPrefs({ ...DEFAULT_READABILITY_PREFS });
    setPrefsState(next);
  }, []);

  return {
    prefs,
    fontScale: prefs.fontScale,
    colorizeDakuten: prefs.colorizeDakuten,
    enlargeKanjiRatio: prefs.enlargeKanjiRatio,
    setFontScale,
    toggleColorizeDakuten,
    toggleEnlargeKanjiRatio,
    updatePrefs,
    resetPrefs
  };
}
