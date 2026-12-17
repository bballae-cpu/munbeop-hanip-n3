import { stripFurigana } from './furiganaParser';

/**
 * 일본어 주관식 빈칸 입력값을 비교 가능한 표준 형태로 정규화합니다.
 * - 후리가나 마크업이 섞여 있으면 표면 한자/글자로 치환
 * - 전각/반각 공백 제거 및 trim
 * - 앞뒤 물결표/장음 기호(`~`, `〜`, `～`, `ー`) 제거
 * - 문장부호(`。`, `、`, `！`, `？`, `!`, `?`) 제거
 */
export function normalizeJapaneseAnswer(input: string): string {
  if (!input) {
    return '';
  }

  return stripFurigana(input)
    .trim()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[。、！？!?]/g, '')
    .replace(/^[~〜～ー]+|[~〜～ー]+$/g, '')
    .replace(/[~〜～]/g, '')
    .trim();
}

/**
 * 정답 후보 문자열에 괄호 옵션(예: `とたん（に）`)이나 구분자(`・`)가 포함된 경우
 * 허용 가능한 모든 변형 정답으로 확장합니다.
 */
function expandAcceptedVariants(answer: string): string[] {
  const parts = answer.split(/[・/]/).map((s) => s.trim()).filter(Boolean);
  const expanded: string[] = [];

  for (const part of parts) {
    expanded.push(part);
    if (/[（(][^）)]+[）)]/.test(part)) {
      // 괄호 안 텍스트 포함 버전 (예: とたんに)
      expanded.push(part.replace(/[（(]([^）)]+)[）)]/g, '$1'));
      // 괄호 안 텍스트 생략 버전 (예: とたん)
      expanded.push(part.replace(/[（(][^）)]+[）)]/g, ''));
    }
  }

  return expanded;
}

/**
 * 사용자의 빈칸 입력값이 허용 정답 목록(히라가나 또는 한자 자동변환 표기) 중 하나와 일치하는지 검사합니다.
 */
export function checkClozeAnswer(userInput: string, acceptedAnswers: string[]): boolean {
  const normalizedUser = normalizeJapaneseAnswer(userInput);
  if (!normalizedUser || !Array.isArray(acceptedAnswers) || acceptedAnswers.length === 0) {
    return false;
  }

  for (const rawAccepted of acceptedAnswers) {
    const variants = expandAcceptedVariants(rawAccepted);
    for (const variant of variants) {
      const normalizedAccepted = normalizeJapaneseAnswer(variant);
      if (normalizedAccepted && normalizedUser === normalizedAccepted) {
        return true;
      }
    }
  }

  return false;
}
