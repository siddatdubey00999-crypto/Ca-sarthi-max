import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MessageSquareText,
  FileCheck2,
  ClipboardList,
  Layers,
  Bell,
  Settings,
  Clock,
  GraduationCap,
  ChevronDown,
  Download,
  Check,
} from 'lucide-react';
import { PAPERS } from './data/syllabus.js';
import {
  KEYS,
  loadJSON,
  loadSettings,
  sanitizeChatsForStorage,
  saveJSON,
  saveSettings,
} from './utils/storage.js';
import ChatWorkspace from './components/ChatWorkspace.jsx';
import ExaminerWorkspace from './components/ExaminerWorkspace.jsx';
import TestArena from './components/TestArena.jsx';
import StudyVault from './components/StudyVault.jsx';
import NoticesDrawer from './components/NoticesDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const VIEWS = [
  { id: 'chat', label: 'Professor', fullLabel: 'CA Professor', icon: MessageSquareText },
  { id: 'examiner', label: 'Examiner', fullLabel: 'Strict Examiner', icon: FileCheck2 },
  { id: 'test', label: 'Tests', fullLabel: 'Test Arena', icon: ClipboardList },
  { id: 'vault', label: 'Vault', fullLabel: 'Study Vault', icon: Layers },
];

export default function App() {
  const [activePaper, setActivePaper] = useState('Paper 1');
  const [activeView, setActiveView] = useState('chat');
  const [settings, setSettings] = useState(() => loadSettings());

  const [chatsByPaper, setChatsByPaper] = useState(() => loadJSON(KEYS.CHATS, {}));
  const [stickies, setStickies] = useState(() => loadJSON(KEYS.STICKIES, []));
  const [mistakes, setMistakes] = useState(() => loadJSON(KEYS.MISTAKES, []));
  const [syllabusProgress, setSyllabusProgress] = useState(() => loadJSON(KEYS.SYLLABUS, {}));
  const [evalHistory, setEvalHistory] = useState(() => loadJSON(KEYS.EVAL_HISTORY, []));

  const [paperMenuOpen, setPaperMenuOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefillChat, setPrefillChat] = useState(null);
  const [prefillExaminer, setPrefillExaminer] = useState(null);

  // PWA Install State
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
    );
  });

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    try {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
    } catch {
      // Ignore user dismiss
    } finally {
      setInstallPrompt(null);
    }
  };

  const reloadAllData = () => {
    setSettings(loadSettings());
    setChatsByPaper(loadJSON(KEYS.CHATS, {}));
    setStickies(loadJSON(KEYS.STICKIES, []));
    setMistakes(loadJSON(KEYS.MISTAKES, []));
    setSyllabusProgress(loadJSON(KEYS.SYLLABUS, {}));
    setEvalHistory(loadJSON(KEYS.EVAL_HISTORY, []));
  };

  const handleSaveSettings = (next) => {
    setSettings(next);
    saveSettings(next);
  };

  // Persist to localStorage ONLY when persist=true (never mid-stream -> zero phone hang!)
  const handleUpdateMessages = useCallback(
    (msgs, opts = { persist: true }) => {
      setChatsByPaper((prev) => {
        const next = { ...prev, [activePaper]: msgs };
        if (opts?.persist !== false) {
          saveJSON(KEYS.CHATS, sanitizeChatsForStorage(next));
        }
        return next;
      });
    },
    [activePaper]
  );

  const handleAddSticky = useCallback((card) => {
    setStickies((prev) => {
      const next = [{ id: Date.now() + Math.random(), createdAt: Date.now(), ...card }, ...prev];
      saveJSON(KEYS.STICKIES, next);
      return next;
    });
  }, []);

  const handleDeleteSticky = useCallback((id) => {
    setStickies((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveJSON(KEYS.STICKIES, next);
      return next;
    });
  }, []);

  const handleAddMistake = useCallback((entry) => {
    setMistakes((prev) => {
      const next = [{ id: Date.now() + Math.random(), mastered: false, ...entry }, ...prev];
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  }, []);

  const handleToggleMistake = useCallback((id) => {
    setMistakes((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, mastered: !m.mastered } : m));
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  }, []);

  const handleDeleteMistake = useCallback((id) => {
    setMistakes((prev) => {
      const next = prev.filter((m) => m.id !== id);
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  }, []);

  const handleCycleChapter = useCallback((key) => {
    setSyllabusProgress((prev) => {
      const cur = prev[key] || 'pending';
      const nextVal = cur === 'pending' ? 'revised' : cur === 'revised' ? 'ready' : 'pending';
      const next = { ...prev, [key]: nextVal };
      saveJSON(KEYS.SYLLABUS, next);
      return next;
    });
  }, []);

  const handleAddEvalHistory = useCallback((item) => {
    setEvalHistory((prev) => {
      const next = [item, ...prev].slice(0, 20);
      saveJSON(KEYS.EVAL_HISTORY, next);
      return next;
    });
  }, []);

  const activePaperObj = PAPERS.find((p) => p.key === activePaper) || PAPERS[0];

  const countdown = useMemo(() => {
    const raw = settings.examDates?.[activePaper];
    if (!raw) return null;
    const target = new Date(`${raw}T14:00:00`);
    const diffMs = target.getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const formatted = target.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return {
      days: days >= 0 ? `${days}d left` : 'Completed',
      formatted,
    };
  }, [settings.examDates, activePaper]);

  const vaultCount = stickies.length + mistakes.filter((m) => !m.mastered).length;

  return (
    <div className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#070b14] text-slate-100">
      {/* Slim 1-Row App Header */}
      <header className="safe-pt z-30 shrink-0 border-b border-slate-800/90 bg-[#0a101d] px-3 py-2 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          {/* Brand + Active Paper Selector */}
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-md shadow-emerald-500/20">
              <GraduationCap className="h-5 w-5" />
            </div>

            <button
              type="button"
              onClick={() => setPaperMenuOpen((v) => !v)}
              className="flex min-w-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0e1628] px-2.5 py-1.5 text-left transition hover:border-emerald-500/45"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-extrabold text-white sm:text-sm">
                    {activePaperObj.short}
                  </span>
                  {countdown && (
                    <span className="hidden rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 sm:inline">
                      {countdown.days}
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] font-medium text-slate-400">
                  CA Sarthi Pro • ICAI New Scheme
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-emerald-400 transition-transform ${
                  paperMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {/* Desktop Navigation Tabs (Hidden on Mobile — Mobile uses Native Bottom Nav) */}
          <nav className="hidden items-center gap-1 rounded-xl border border-slate-800/90 bg-[#070b14] p-1 md:flex">
            {VIEWS.map((v) => {
              const Icon = v.icon;
              const active = activeView === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveView(v.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{v.fullLabel}</span>
                  {v.id === 'vault' && vaultCount > 0 && (
                    <span className="rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                      {vaultCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Action Icons */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!isInstalled && installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-sm shadow-emerald-500/25 transition hover:bg-emerald-400"
                title="Install CA Sarthi Pro App"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNoticesOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-[#0e1628] text-amber-400 transition hover:border-amber-500/40 sm:w-auto sm:gap-1.5 sm:px-2.5"
              title="ICAI Notices"
            >
              <Bell className="h-4 w-4" />
              <span className="hidden text-xs font-medium text-slate-200 lg:inline">Notices</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-[#0e1628] text-slate-300 transition hover:border-emerald-500/40 hover:text-white sm:w-auto sm:gap-1.5 sm:px-2.5"
              title="Settings & Engine"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden text-xs font-medium text-slate-200 lg:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Paper Selector Dropdown Overlay */}
      {paperMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55"
          onClick={() => setPaperMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-3 mt-14 max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] p-3 shadow-2xl sm:ml-5"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Switch CA Foundation Paper
              </span>
              {countdown && (
                <button
                  type="button"
                  onClick={() => {
                    setPaperMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400"
                >
                  <Clock className="h-3 w-3" />
                  {countdown.formatted} ({countdown.days})
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {PAPERS.map((p) => {
                const active = activePaper === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => {
                      setActivePaper(p.key);
                      setPaperMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-slate-800/80 bg-[#080d19] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{p.title}</div>
                      <div className="text-[11px] text-slate-400">{p.type}</div>
                    </div>
                    {active && <Check className="h-4 w-4 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (Strictly Scroll-Contained) */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeView === 'chat' && (
          <ChatWorkspace
            paperKey={activePaper}
            messages={chatsByPaper[activePaper] || []}
            onUpdateMessages={handleUpdateMessages}
            settings={settings}
            onSaveSticky={handleAddSticky}
            prefillPrompt={prefillChat}
            onClearPrefill={() => setPrefillChat(null)}
          />
        )}

        {activeView === 'examiner' && (
          <ExaminerWorkspace
            paperKey={activePaper}
            settings={settings}
            prefillQuestion={prefillExaminer}
            onClearPrefill={() => setPrefillExaminer(null)}
            onSaveSticky={handleAddSticky}
            onSaveMistake={handleAddMistake}
            evalHistory={evalHistory}
            onAddHistory={handleAddEvalHistory}
          />
        )}

        {activeView === 'test' && (
          <TestArena
            paperKey={activePaper}
            settings={settings}
            onSaveMistake={handleAddMistake}
            onJumpToExaminer={(qObj) => {
              setPrefillExaminer(qObj);
              setActiveView('examiner');
            }}
          />
        )}

        {activeView === 'vault' && (
          <StudyVault
            stickies={stickies}
            onAddSticky={handleAddSticky}
            onDeleteSticky={handleDeleteSticky}
            mistakes={mistakes}
            onToggleMistakeMastered={handleToggleMistake}
            onDeleteMistake={handleDeleteMistake}
            syllabusProgress={syllabusProgress}
            onCycleChapterStatus={handleCycleChapter}
            onAskChapterInMentor={(pKey, ch) => {
              setActivePaper(pKey);
              setPrefillChat({
                mode: 'explain_exam',
                text: `${ch} chapter ke saare high-weightage concepts, important formulas/sections aur ICAI exam traps mujhe Concept + Exam Sheet format mein samjhao.`,
              });
              setActiveView('chat');
            }}
          />
        )}
      </main>

      {/* Native Mobile Bottom Navigation Bar */}
      <nav className="safe-pb z-30 shrink-0 border-t border-slate-800/90 bg-[#0a101d] md:hidden">
        <div className="grid grid-cols-4 px-1.5 py-1">
          {VIEWS.map((v) => {
            const Icon = v.icon;
            const active = activeView === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveView(v.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? 'bg-emerald-500/15' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span>{v.label}</span>
                {v.id === 'vault' && vaultCount > 0 && (
                  <span className="absolute right-3 top-1 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                    {vaultCount > 99 ? '99+' : vaultCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <NoticesDrawer open={noticesOpen} onClose={() => setNoticesOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
        onRestored={reloadAllData}
        canInstall={!isInstalled && Boolean(installPrompt)}
        isInstalled={isInstalled}
        onInstallApp={handleInstallApp}
      />
    </div>
  );
}
