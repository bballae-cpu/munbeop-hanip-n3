import React from 'react';
import { FuriganaTextProps } from '../types/contracts';
import { parseFurigana } from '../lib/furiganaParser';
import { tokenizeInteractiveSentence } from '../lib/wordTokenizer';
import {
  renderColoredJapaneseText,
  useReadabilityPrefs
} from '../lib/japaneseTypography';
import { useAppStore } from '../store/useAppStore';

export type { FuriganaTextProps };

function renderPlainWithBlankHighlight(
  rawText: string,
  keyPrefix: string,
  colorizeDakuten: boolean,
  enlargeKanji: boolean
): React.ReactNode {
  if (!rawText.includes('___')) {
    return renderColoredJapaneseText(rawText, {
      colorizeDakuten,
      enlargeKanji,
      keyPrefix: `${keyPrefix}-c`
    });
  }

  const parts = rawText.split('___');
  return parts.map((part, idx) => (
    <React.Fragment key={`${keyPrefix}-b-${idx}`}>
      {part
        ? renderColoredJapaneseText(part, {
            colorizeDakuten,
            enlargeKanji,
            keyPrefix: `${keyPrefix}-bp-${idx}`
          })
        : null}
      {idx < parts.length - 1 && (
        <span
          className="inline-flex items-center justify-center mx-1 px-2.5 py-0.5 rounded-md bg-indigo-500/10 dark:bg-indigo-400/15 border-b-2 border-indigo-500 dark:border-indigo-400 text-indigo-600 dark:text-indigo-300 font-bold tracking-widest select-none align-baseline"
          aria-label="빈칸"
        >
          ___
        </span>
      )}
    </React.Fragment>
  ));
}

export function FuriganaText({
  text,
  className = '',
  forceFurigana,
  enableWordClick = false,
  contextGrammar,
  exampleSentence,
  exampleTranslation
}: FuriganaTextProps) {
  const showFuriganaSetting = useAppStore((s) => s.settings.showFurigana);
  const openWordPopup = useAppStore((s) => s.openWordPopup);
  const { colorizeDakuten, enlargeKanjiRatio } = useReadabilityPrefs();

  const shouldShowFurigana =
    forceFurigana !== undefined ? forceFurigana : showFuriganaSetting;

  const renderMarkupSegments = (markup: string, keyPrefix: string) => {
    const segments = parseFurigana(markup);
    return segments.map((seg, idx) => {
      if (seg.type === 'ruby' && seg.reading) {
        if (shouldShowFurigana) {
          return (
            <ruby key={`${keyPrefix}-r-${idx}`} className="mx-[0.5px]">
              {renderColoredJapaneseText(seg.text, {
                colorizeDakuten,
                enlargeKanji: enlargeKanjiRatio,
                keyPrefix: `${keyPrefix}-rb-${idx}`
              })}
              <rt>
                {renderColoredJapaneseText(seg.reading, {
                  colorizeDakuten,
                  enlargeKanji: false,
                  keyPrefix: `${keyPrefix}-rt-${idx}`
                })}
              </rt>
            </ruby>
          );
        }
        return (
          <React.Fragment key={`${keyPrefix}-t-${idx}`}>
            {renderColoredJapaneseText(seg.text, {
              colorizeDakuten,
              enlargeKanji: enlargeKanjiRatio,
              keyPrefix: `${keyPrefix}-tb-${idx}`
            })}
          </React.Fragment>
        );
      }

      return (
        <React.Fragment key={`${keyPrefix}-p-${idx}`}>
          {renderPlainWithBlankHighlight(
            seg.text,
            `${keyPrefix}-${idx}`,
            colorizeDakuten,
            enlargeKanjiRatio
          )}
        </React.Fragment>
      );
    });
  };

  if (!text) {
    return null;
  }

  const renderContent = () => {
    if (!enableWordClick) {
      return renderMarkupSegments(text, 'seg');
    }

    const tokens = tokenizeInteractiveSentence(
      text,
      contextGrammar,
      exampleTranslation
    );

    return tokens.map((token, idx) => {
      if (token.isClickable && token.wordInfo) {
        const wordInfo = token.wordInfo;
        const handleTrigger = (e: React.MouseEvent | React.KeyboardEvent) => {
          e.stopPropagation();
          openWordPopup({
            ...wordInfo,
            exampleSentence: exampleSentence ?? text,
            exampleTranslation:
              exampleTranslation ?? wordInfo.exampleTranslation,
            sourceGrammarId: contextGrammar?.id ?? wordInfo.sourceGrammarId
          });
        };

        return (
          <span
            key={`tok-${idx}`}
            role="button"
            tabIndex={0}
            onClick={handleTrigger}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTrigger(e);
              }
            }}
            title={`${wordInfo.baseForm} (${wordInfo.reading}) · 뜻 보기`}
            className="underline decoration-dotted decoration-indigo-400/80 dark:decoration-indigo-400/70 underline-offset-4 hover:bg-indigo-500/15 active:bg-indigo-500/25 rounded px-0.5 cursor-pointer transition"
          >
            {renderMarkupSegments(token.rawMarkup, `tok-${idx}`)}
          </span>
        );
      }

      return (
        <React.Fragment key={`tok-${idx}`}>
          {renderMarkupSegments(token.rawMarkup, `tok-${idx}`)}
        </React.Fragment>
      );
    });
  };

  if (className.trim()) {
    return (
      <span className={className.trim()}>
        <span className="font-jp jp-furigana-text">{renderContent()}</span>
      </span>
    );
  }

  return <span className="font-jp jp-furigana-text">{renderContent()}</span>;
}

export default FuriganaText;
