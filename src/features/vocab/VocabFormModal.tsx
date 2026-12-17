import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookPlus, Check, Edit3, Sparkles, X } from 'lucide-react';
import { FuriganaText } from '../../components/FuriganaText';
import { useAppStore } from '../../store/useAppStore';
import { PartOfSpeech, SavedVocabItem } from '../../types/grammar';
import { ALL_POS_OPTIONS } from './vocabUtils';

export interface VocabFormModalProps {
  isOpen: boolean;
  editingItem?: SavedVocabItem | null;
  onClose: () => void;
  onSaved?: (saved: SavedVocabItem | null, isEdit: boolean) => void;
}

export function VocabFormModal({
  isOpen,
  editingItem = null,
  onClose,
  onSaved
}: VocabFormModalProps) {
  const addCustomVocab = useAppStore((s) => s.addCustomVocab);
  const updateVocabItem = useAppStore((s) => s.updateVocabItem);

  const isEditMode = Boolean(editingItem);

  const [baseForm, setBaseForm] = useState('');
  const [reading, setReading] = useState('');
  const [pos, setPos] = useState<PartOfSpeech>('명사');
  const [meaning, setMeaning] = useState('');
  const [kanjiNote, setKanjiNote] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [exampleTranslation, setExampleTranslation] = useState('');
  const [manualWeakFlag, setManualWeakFlag] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setBaseForm(editingItem.baseForm);
      setReading(editingItem.reading);
      setPos(editingItem.pos);
      setMeaning(editingItem.meaning);
      setKanjiNote(editingItem.kanjiNote ?? '');
      setExampleSentence(editingItem.exampleSentence ?? '');
      setExampleTranslation(editingItem.exampleTranslation ?? '');
      setManualWeakFlag(editingItem.manualWeakFlag);
    } else {
      setBaseForm('');
      setReading('');
      setPos('명사');
      setMeaning('');
      setKanjiNote('');
      setExampleSentence('');
      setExampleTranslation('');
      setManualWeakFlag(false);
    }
    setErrorMsg(null);
  }, [isOpen, editingItem]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPureKana = /^[\u3040-\u309F\u30A0-\u30FFー・\s]+$/.test(baseForm.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedBase = baseForm.trim();
    const trimmedReading = reading.trim() || (isPureKana ? trimmedBase : '');
    const trimmedMeaning = meaning.trim();

    if (!trimmedBase) {
      setErrorMsg('단어(한자 또는 일본어 표기)를 입력해 주세요.');
      return;
    }
    if (!trimmedReading) {
      setErrorMsg('히라가나 읽기를 입력해 주세요.');
      return;
    }
    if (!trimmedMeaning) {
      setErrorMsg('한국어 뜻을 입력해 주세요.');
      return;
    }

    const cleanKanjiNote = kanjiNote.trim() || undefined;
    const cleanExampleSentence = exampleSentence.trim() || undefined;
    const cleanExampleTranslation = exampleTranslation.trim() || undefined;

    if (editingItem) {
      updateVocabItem(editingItem.id, {
        baseForm: trimmedBase,
        reading: trimmedReading,
        pos,
        meaning: trimmedMeaning,
        kanjiNote: cleanKanjiNote,
        exampleSentence: cleanExampleSentence,
        exampleTranslation: cleanExampleTranslation,
        manualWeakFlag
      });
      onSaved?.(null, true);
      onClose();
      return;
    }

    const created = addCustomVocab({
      baseForm: trimmedBase,
      reading: trimmedReading,
      pos,
      meaning: trimmedMeaning,
      kanjiNote: cleanKanjiNote,
      exampleSentence: cleanExampleSentence,
      exampleTranslation: cleanExampleTranslation
    });

    if (manualWeakFlag) {
      updateVocabItem(created.id, { manualWeakFlag: true });
    }

    onSaved?.(created, false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vocab-form-title"
    >
      <div
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              {isEditMode ? <Edit3 className="w-4 h-4" /> : <BookPlus className="w-4 h-4" />}
            </div>
            <div>
              <h2
                id="vocab-form-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {isEditMode ? '단어 정보 수정' : '나만의 단어 직접 추가'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditMode
                  ? '뜻·한자 메모·나만의 예문을 자유롭게 다듬어 보세요'
                  : '공부하다 만난 일본어 어휘를 내 단어장에 기록하세요'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* 단어 표기 & 읽기 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                단어 / 한자 표기 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                lang="ja"
                value={baseForm}
                onChange={(e) => {
                  setBaseForm(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="예: 合格, 諦める, せっかく"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm font-jp text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  히라가나 읽기 <span className="text-rose-500">*</span>
                </label>
                {baseForm.trim() && isPureKana && reading !== baseForm.trim() && (
                  <button
                    type="button"
                    onClick={() => setReading(baseForm.trim())}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    표기 그대로 입력
                  </button>
                )}
              </div>
              <input
                type="text"
                lang="ja"
                value={reading}
                onChange={(e) => {
                  setReading(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="예: ごうかく, あきらめる"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm font-jp text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* 품사 선택 & 한국어 뜻 */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                품사 <span className="text-rose-500">*</span>
              </label>
              <select
                value={pos}
                onChange={(e) => setPos(e.target.value as PartOfSpeech)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {ALL_POS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                한국어 뜻 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={meaning}
                onChange={(e) => {
                  setMeaning(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="예: 합격 / 포기하다, 단념하다"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* 한자 훈·음 / 암기 메모 */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              한자 훈·음 / 암기 메모 <span className="text-slate-400 font-normal">(선택)</span>
            </label>
            <input
              type="text"
              value={kanjiNote}
              onChange={(e) => setKanjiNote(e.target.value)}
              placeholder="예: 合(합할 합)·格(격식 격) / 타동사·자동사 주의"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* 나만의 예문 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                나만의 일본어 예문 <span className="text-slate-400 font-normal">(선택)</span>
              </label>
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                [漢字|かんじ] 후리가나 지원
              </span>
            </div>
            <textarea
              rows={2}
              lang="ja"
              value={exampleSentence}
              onChange={(e) => setExampleSentence(e.target.value)}
              placeholder="예: [試験|しけん]に[合格|ごうかく]したおかげで安心したよ。"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm font-jp text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
            {exampleSentence.trim() && (
              <div className="mt-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-sm font-jp text-slate-800 dark:text-slate-200">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                  미리보기
                </span>
                <FuriganaText text={exampleSentence} forceFurigana={true} />
              </div>
            )}
          </div>

          {/* 예문 한국어 해석 */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              예문 한국어 해석 <span className="text-slate-400 font-normal">(선택)</span>
            </label>
            <input
              type="text"
              value={exampleTranslation}
              onChange={(e) => setExampleTranslation(e.target.value)}
              placeholder="예: 시험에 합격한 덕분에 안심했어."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* 취약 단어 수동 체크 */}
          <button
            type="button"
            onClick={() => setManualWeakFlag((prev) => !prev)}
            className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl border text-left transition ${
              manualWeakFlag
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/70 text-amber-900 dark:text-amber-200'
                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  manualWeakFlag ? 'text-amber-500' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="text-xs font-semibold">헷갈리는 단어 (자주 틀리는 단어장 ⚠️)</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  체크하면 자주 틀리는 단어장 탭에서 집중 복습할 수 있어요
                </p>
              </div>
            </div>
            <div
              className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                manualWeakFlag
                  ? 'bg-amber-500 border-amber-500 text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
              }`}
            >
              {manualWeakFlag && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-2 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-[1.6] py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition"
            >
              {isEditMode ? '변경사항 저장' : '내 단어장에 추가'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default VocabFormModal;
