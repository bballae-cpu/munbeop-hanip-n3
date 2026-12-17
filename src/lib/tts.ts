/**
 * 앱 전역 TTS 진입점.
 * tts-specialist의 고품질 엔진(japaneseVoice)으로 위임하여
 * - 사용자가 고른 원어민 목소리(없으면 최고 품질 자동 선택)
 * - [漢字|かんじ] 후리가나 기반 한자 오독 방지
 * - 빈칸(___)을 "언더스코어" 대신 자연스러운 쉼으로 처리
 * 를 모든 TtsButton·자동 재생에 공통 적용합니다.
 */
import {
  cancelJapaneseSpeech,
  isJapaneseSpeechSupported,
  speakAccurateJapanese
} from './japaneseVoice';

export function isTtsSupported(): boolean {
  return isJapaneseSpeechSupported();
}

export function stopSpeaking(): void {
  cancelJapaneseSpeech();
}

export function speakJapanese(text: string, rate: number = 1.0, onEnd?: () => void): void {
  if (!isJapaneseSpeechSupported() || !text?.trim()) {
    onEnd?.();
    return;
  }
  let done = false;
  const finish = () => {
    if (!done) {
      done = true;
      onEnd?.();
    }
  };
  speakAccurateJapanese({
    text,
    rate,
    mode: 'kana-priority',
    onEnd: finish,
    onError: finish
  }).catch(finish);
}
