import { VoicePlayer } from '../../components/VoicePlayer';
import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GitCompareArrows,
  Infinity as InfinityIcon,
  Layers,
  RotateCcw,
  Sparkles,
  Star
} from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { TtsButton } from '../../components/TtsButton';
import { MAX_SRS_STAGE, SRS_STAGES } from '../../constants/srsIntervals';
import { makeVocabId } from '../../data';
import { formatRelativeReviewTime } from '../../lib/srsEngine';
import { useAppStore } from '../../store/useAppStore';
import { ClozeQuestion, GrammarItem, GrammarVocab, SrsProgress } from '../../types/grammar';

export interface ClozeAnswerCardProps {
  grammar: GrammarItem;
  question: ClozeQuestion;
  userInput: string;
  isCorrect: boolean;
  gaveUp: boolean;
  isRetry: boolean;
  srsProgress: SrsProgress;
  isLastItemAfterThis: boolean;
  isWrongNoteMode: boolean;
  onNext: () => void;
}

export function ClozeAnswerCard({
  grammar,
  question,
  userInput,
  isCorrect,
  gaveUp,
  isRetry,
  srsProgress,
  isLastItemAfterThis,
  isWrongNoteMode,
  onNext
}: ClozeAnswerCardProps) {
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const openGrammarModal = useAppStore((s) => s.openGrammarModal);
  const openWordPopup = useAppStore((s) => s.openWordPopup);
  const vocabMap = useAppStore((s) => s.vocabMap);
  const wrongGrammarIds = useAppStore((s) => s.wrongGrammarIds);
  const clearWrongGrammar = useAppStore((s) => s.clearWrongGrammar);
  const maxSrsIntervalDays = useAppStore((s) => s.settings.maxSrsIntervalDays);

  const isBookmarked = bookmarks.includes(grammar.id);
  const isInWrongList = wrongGrammarIds.includes(grammar.id);

  const stageMeta = SRS_STAGES[srsProgress.stage] ?? SRS_STAGES[0];
  const relativeNextTime = formatRelativeReviewTime(srsProgress.nextReviewAt);
  const primaryAnswer = question.acceptedAnswers[0] ?? '';
  const alternateAnswers = question.acceptedAnswers.slice(1);

  const handleVocabChipClick = (vocab: GrammarVocab) => {
    openWordPopup({
      surface: vocab.surface,
      baseForm: vocab.baseForm,
      reading: vocab.reading,
      pos: vocab.pos,
      meaning: vocab.meaning,
      kanjiNote: vocab.kanjiNote,
      exampleSentence: question.fullSentence,
      exampleTranslation: question.translation,
      sourceGrammarId: grammar.id
    });
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
      {/* 1. 정오답 판정 헤더 카드 */}
      <div
        className={`rounded-2xl border p-4 shadow-sm ${
          isCorrect
            ? isRetry
              ? 'bg-teal-50/90 border-teal-200 dark:bg-teal-950/40 dark:border-teal-800/70'
              : 'bg-emerald-50/90 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800/70'
            : 'bg-rose-50/90 border-rose-200 dark:bg-rose-950/40 dark:border-rose-800/70'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isCorrect ? (
              <CheckCircle2
                className={`w-6 h-6 shrink-0 ${
                  isRetry
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
            ) : (
              <AlertCircle className="w-6 h-6 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <div>
              <p
                className={`text-base font-bold ${
                  isCorrect
                    ? isRetry
                      ? 'text-teal-800 dark:text-teal-200'
                      : 'text-emerald-800 dark:text-emerald-200'
                    : 'text-rose-800 dark:text-rose-200'
                }`}
              >
                {isCorrect
                  ? isRetry
                    ? '재도전 성공! 직접 입력해 맞혔어요'
                    : '정답이에요!'
                  : gaveUp
                  ? '정답을 확인해 볼까요? 이 문항은 잠시 후 다시 도전해요'
                  : '아쉬워요! 오늘 세션 끝에서 다시 한 번 풀어볼게요'}
              </p>
              {!isCorrect && (
                <p className="text-xs text-rose-600/90 dark:text-rose-300/90 mt-0.5 flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>오늘 세션을 끝내기 전에 직접 정답을 입력해야 완료됩니다</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 내 입력 vs 정답 비교 */}
        <div className="mt-3 pt-3 border-t border-black/5 dark:border-white/10 space-y-1.5">
          {!isCorrect && userInput.trim().length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-200/70 text-rose-800 dark:bg-rose-900/70 dark:text-rose-200">
                내 입력
              </span>
              <span className="font-jp line-through text-rose-600 dark:text-rose-300 font-medium">
                {userInput.trim()}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-baseline gap-2">
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded ${
                isCorrect
                  ? 'bg-emerald-200/80 text-emerald-900 dark:bg-emerald-900/70 dark:text-emerald-200'
                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-200'
              }`}
            >
              정답
            </span>
            <span className="font-jp text-xl font-bold text-slate-900 dark:text-white">
              <FuriganaText text={primaryAnswer} />
            </span>
            {alternateAnswers.length > 0 && (
              <span className="text-xs text-slate-600 dark:text-slate-300 font-jp">
                (허용 표기: {alternateAnswers.join(' · ')})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. 완성 예문 (단어 클릭 가능) + TTS 발음 */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            완성 예문 · 단어를 탭하면 사전이 열려요
          </span>
        </div>
        <VoicePlayer text={question.fullSentence} />

        <div className="text-xl sm:text-[22px] font-medium text-slate-900 dark:text-slate-50 leading-[2.2] tracking-wide">
          <FuriganaText
            text={question.fullSentence}
            enableWordClick={true}
            contextGrammar={grammar}
            exampleSentence={question.fullSentence}
            exampleTranslation={question.translation}
          />
        </div>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
          {question.translation}
        </p>
      </div>

      {/* 3. 망각곡선 다음 복습 예정 배너 (졸업 없음 영구 순환!) */}
      <div className="rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-600 text-white">
              Stage {srsProgress.stage}
            </span>
            <span className="text-sm font-bold text-indigo-950 dark:text-indigo-100">
              {stageMeta.stage === MAX_SRS_STAGE
                ? `${maxSrsIntervalDays}일 주기 다시 복습`
                : `${stageMeta.intervalText} 다시 복습`}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-white/80 dark:bg-slate-900/70 px-2 py-0.5 rounded-full border border-indigo-200/60 dark:border-indigo-800">
            <InfinityIcon className="w-3.5 h-3.5" />
            졸업 없음 · 영구 순환 ({relativeNextTime})
          </span>
        </div>

        {/* 10단계(Stage 0~9) 미니 인디케이터 */}
        <div className="grid grid-cols-10 gap-1 pt-0.5" aria-label={`SRS Stage ${srsProgress.stage} of ${MAX_SRS_STAGE}`}>
          {SRS_STAGES.map((st) => {
            const active = st.stage <= srsProgress.stage;
            const current = st.stage === srsProgress.stage;
            return (
              <div
                key={st.stage}
                className={`h-1.5 rounded-full transition-all ${
                  current
                    ? 'bg-indigo-600 dark:bg-indigo-400 ring-2 ring-indigo-400/40'
                    : active
                    ? 'bg-indigo-400/80 dark:bg-indigo-500/70'
                    : 'bg-indigo-200/60 dark:bg-slate-800'
                }`}
              />
            );
          })}
        </div>

        <p className="text-xs text-indigo-800/90 dark:text-indigo-200/85 leading-relaxed">
          {isRetry && isCorrect
            ? '앞서 같은 세션에서 틀렸던 재도전 문항이므로 중복 단계 승급을 막고 Stage 0(1시간 뒤 단기 재확인)으로 안전하게 유지됩니다.'
            : `${stageMeta.description} (최대 ${maxSrsIntervalDays}일 주기로 평생 잊지 않게 반복)`}
        </p>
      </div>

      {/* 4. 핵심 문법 해설 카드 (뜻 · 접속 · 뉘앙스 · 유사 문법 비교) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {grammar.level} 핵심 문법
              </span>
              {isWrongNoteMode && isCorrect && !isRetry && isInWrongList && (
                <button
                  type="button"
                  onClick={() => clearWrongGrammar(grammar.id)}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 transition"
                >
                  ✓ 오답노트에서 해제
                </button>
              )}
            </div>
            <h3 className="font-jp text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1">
              <FuriganaText text={grammar.expression} />
            </h3>
            <p className="text-sm sm:text-base font-semibold text-indigo-600 dark:text-indigo-300 mt-0.5">
              {grammar.meaning}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleBookmark(grammar.id)}
              aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
              title={isBookmarked ? '북마크 해제' : '북마크 저장'}
              className={`p-2 rounded-xl border transition ${
                isBookmarked
                  ? 'bg-amber-50 border-amber-300 text-amber-500 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-400'
                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
              }`}
            >
              <Star className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => openGrammarModal(grammar.id)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>상세</span>
            </button>
          </div>
        </div>

        {/* 접속 형태 */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
            <Layers className="w-3.5 h-3.5 text-indigo-500" />
            <span>접속 형태</span>
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed font-jp">
            {grammar.connection}
          </p>
        </div>

        {/* 핵심 뉘앙스 */}
        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-800/50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>핵심 뉘앙스 & 주의점</span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {grammar.nuance}
          </p>
        </div>

        {/* 유사 문법 비교 */}
        {grammar.similarGrammars && grammar.similarGrammars.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
              <GitCompareArrows className="w-3.5 h-3.5 text-rose-500" />
              <span>헷갈리는 유사 문법 비교</span>
            </div>
            <div className="space-y-1.5">
              {grammar.similarGrammars.map((sim, idx) => (
                <div
                  key={`${sim.expression}-${idx}`}
                  className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 px-3 py-2.5 text-sm"
                >
                  <span className="inline-block font-jp font-bold text-rose-600 dark:text-rose-300 mr-2">
                    vs <FuriganaText text={sim.expression} />
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {sim.difference}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 5. 핵심 어휘 원터치 칩 (클릭 시 WordDetailSheet 오픈 & 단어장 저장) */}
      {grammar.vocab && grammar.vocab.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              예문 핵심 단어 · 터치하여 한자/품사 확인 & 단어장 저장
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {grammar.vocab.map((v, idx) => {
              const vocabId = makeVocabId(v.baseForm, v.reading);
              const savedItem = vocabMap[vocabId];
              const isSaved = Boolean(savedItem?.inMyVocab);

              return (
                <button
                  key={`${vocabId}-${idx}`}
                  type="button"
                  onClick={() => handleVocabChipClick(v)}
                  className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-left transition active:scale-95 ${
                    isSaved
                      ? 'bg-amber-50/80 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700/80 dark:text-amber-100'
                      : 'bg-slate-50 hover:bg-indigo-50/70 border-slate-200 hover:border-indigo-300 text-slate-800 dark:bg-slate-800/80 dark:hover:bg-indigo-950/50 dark:border-slate-700 dark:text-slate-100'
                  }`}
                >
                  <span className="font-jp font-bold text-sm">
                    <FuriganaText
                      text={
                        v.baseForm !== v.reading
                          ? `[${v.baseForm}|${v.reading}]`
                          : v.baseForm
                      }
                    />
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {v.meaning}
                  </span>
                  {isSaved && (
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. 다음 문항 / 세션 결과 이동 버튼 */}
      <div className="pt-1 pb-4">
        <button
          type="button"
          onClick={onNext}
          className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-base shadow-md shadow-indigo-500/25 flex items-center justify-center gap-2 transition"
        >
          <span>
            {!isCorrect
              ? '다음 문제로 (이 문항은 끝에서 재도전)'
              : isLastItemAfterThis
              ? '세션 결과 확인하기'
              : '다음 문제'}
          </span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
