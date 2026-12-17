export interface FuriganaSegment {
  type: 'text' | 'ruby';
  text: string;
  reading?: string;
}

const FURIGANA_REGEX = /\[([^\[\]|]+)\|([^\[\]|]+)\]/g;

/**
 * `[漢字|かんじ]` 형태의 마크업 문자열을 일반 텍스트와 루비(후리가나) 세그먼트 배열로 파싱합니다.
 */
export function parseFurigana(markup: string): FuriganaSegment[] {
  if (!markup) {
    return [];
  }

  const segments: FuriganaSegment[] = [];
  let lastIndex = 0;
  const regex = new RegExp(FURIGANA_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(markup)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        text: markup.slice(lastIndex, match.index)
      });
    }

    segments.push({
      type: 'ruby',
      text: match[1],
      reading: match[2]
    });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < markup.length) {
    segments.push({
      type: 'text',
      text: markup.slice(lastIndex)
    });
  }

  return segments;
}

/**
 * `[漢字|かんじ]` 마크업에서 후리가나를 제거하고 순수 표면 문자열(`漢字`)만 반환합니다.
 */
export function stripFurigana(markup: string): string {
  if (!markup) {
    return '';
  }
  return markup.replace(FURIGANA_REGEX, '$1');
}
