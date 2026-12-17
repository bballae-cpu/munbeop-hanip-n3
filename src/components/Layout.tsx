import React, { useEffect, useMemo } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Home,
  Moon,
  Sun,
  Trophy
} from 'lucide-react';
import { ALL_GRAMMARS } from '../data';
import { getDueReviewQuestions, isWeakVocab } from '../lib/srsEngine';
import { useAppStore } from '../store/useAppStore';
import { MainTabId } from '../types/grammar';
import { GrammarDetailModal } from './GrammarDetailModal';
import { WordDetailSheet } from './WordDetailSheet';
import { ReadabilityControls } from './ReadabilityControls';

export interface LayoutProps {
  children: React.ReactNode;
}

interface NavTabConfig {
  id: MainTabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  badgeStyle?: string;
}

export function Layout({ children }: LayoutProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const activeClozeSession = useAppStore((s) => s.activeClozeSession);
  const srsMap = useAppStore((s) => s.srsMap);
  const vocabMap = useAppStore((s) => s.vocabMap);
  const settings = useAppStore((s) => s.settings);
  const toggleFurigana = useAppStore((s) => s.toggleFurigana);
  const toggleDarkMode = useAppStore((s) => s.toggleDarkMode);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', settings.darkMode);
    }
  }, [settings.darkMode]);

  const dueReviewCount = useMemo(
    () => getDueReviewQuestions(ALL_GRAMMARS, srsMap).length,
    [srsMap]
  );

  const weakVocabCount = useMemo(
    () => Object.values(vocabMap).filter((item) => isWeakVocab(item)).length,
    [vocabMap]
  );

  const tabs: NavTabConfig[] = [
    {
      id: 'home',
      label: '학습홈',
      Icon: Home,
      badgeCount: dueReviewCount,
      badgeStyle: 'bg-indigo-600 text-white'
    },
    {
      id: 'dictionary',
      label: '문법사전',
      Icon: BookOpen
    },
    {
      id: 'vocab',
      label: '단어장',
      Icon: BookMarked,
      badgeCount: weakVocabCount,
      badgeStyle: 'bg-rose-500 text-white'
    },
    {
      id: 'quiz',
      label: '실전퀴즈',
      Icon: Trophy
    },
    {
      id: 'records',
      label: '내기록',
      Icon: BarChart3
    }
  ];

  const isInClozeSession = activeClozeSession !== null;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-md mx-auto min-h-screen bg-slate-50 dark:bg-slate-900 shadow-xl shadow-slate-200/60 dark:shadow-black/40 flex flex-col relative border-x border-slate-200/70 dark:border-slate-800/80">
        {/* Top Sticky Header (hidden during active full-screen Cloze session which renders its own header) */}
        {!isInClozeSession && (
          <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 px-4 h-14 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 text-left group focus:outline-none"
            >
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-extrabold text-xs flex items-center justify-center shadow-sm shadow-indigo-500/30 group-active:scale-95 transition">
                N3
              </span>
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                  문법한입 <span className="text-indigo-600 dark:text-indigo-400">N3</span>
                </h1>
                <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
                  직접 써서 외우는 영구 순환 문법
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              {/* One-touch Furigana (あ) Toggle */}
              <button
                type="button"
                onClick={toggleFurigana}
                aria-pressed={settings.showFurigana}
                aria-label={`후리가나 표시 ${settings.showFurigana ? '끄기' : '켜기'}`}
                title={`한자 위 후리가나 ${settings.showFurigana ? '표시 중 (클릭하여 끄기)' : '꺼짐 (클릭하여 켜기)'}`}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold transition active:scale-95 border ${
                  settings.showFurigana
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800'
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}
              >
                <span className="font-jp text-sm leading-none">あ</span>
                <span className="text-[11px]">
                  {settings.showFurigana ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Dark Mode Toggle */}
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-pressed={settings.darkMode}
                aria-label={settings.darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
                title={settings.darkMode ? '라이트 모드 ☀️' : '다크 모드 🌙'}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-amber-300 transition active:scale-95"
              >
                {settings.darkMode ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </header>
        )}
        {!isInClozeSession && (
          <div className="sticky top-14 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 px-3 py-1.5">
            <ReadabilityControls compact />
          </div>
        )}

        {/* Main View */}
        <main className={`flex-1 ${isInClozeSession ? '' : 'pb-20'}`}>
          {children}
        </main>

        {/* Bottom Fixed 5-Tab Navigation */}
        {!isInClozeSession && (
          <nav
            aria-label="하단 메인 탭 내비게이션"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-1.5 py-1.5"
          >
            <div className="grid grid-cols-5 gap-1">
              {tabs.map(({ id, label, Icon, badgeCount, badgeStyle }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition select-none ${
                      isActive
                        ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/50 font-bold'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
                    }`}
                  >
                    <div className="relative">
                      <Icon
                        className={`w-5 h-5 transition-transform ${
                          isActive ? 'scale-105 stroke-[2.3]' : 'stroke-[1.9]'
                        }`}
                      />
                      {badgeCount !== undefined && badgeCount > 0 && (
                        <span
                          className={`absolute -top-1.5 -right-3 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center shadow-xs ${
                            badgeStyle ?? 'bg-indigo-600 text-white'
                          }`}
                        >
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </div>
                    <span className="mt-1 text-[11px] leading-none">{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Global Overlays Mounted Once in Layout */}
        <GrammarDetailModal />
        <WordDetailSheet />
      </div>
    </div>
  );
}

export default Layout;
