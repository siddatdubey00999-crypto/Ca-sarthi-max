import React, { useMemo, useState } from 'react';
import {
  MessageSquareText,
  FileCheck2,
  ClipboardList,
  Layers,
  Bell,
  Settings,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { PAPERS } from './data/syllabus.js';
import { KEYS, loadJSON, loadSettings, saveJSON, saveSettings } from './utils/storage.js';
import ChatWorkspace from './components/ChatWorkspace.jsx';
import ExaminerWorkspace from './components/ExaminerWorkspace.jsx';
import TestArena from './components/TestArena.jsx';
import StudyVault from './components/StudyVault.jsx';
import NoticesDrawer from './components/NoticesDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const VIEWS = [
  { id: 'chat', label: 'Deep Mentor', icon: MessageSquareText },
  { id: 'examiner', label: 'Paper Examiner', icon: FileCheck2 },
  { id: 'test', label: 'Test Arena', icon: ClipboardList },
  { id: 'vault', label: 'Study Vault', icon: Layers },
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

  const [noticesOpen, setNoticesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefillChat, setPrefillChat] = useState(null);
  const [prefillExaminer, setPrefillExaminer] = useState(null);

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

  const handleUpdateMessages = (msgs) => {
    setChatsByPaper((prev) => {
      const next = { ...prev, [activePaper]: msgs };
      saveJSON(KEYS.CHATS, next);
      return next;
    });
  };

  const handleAddSticky = (card) => {
    setStickies((prev) => {
      const next = [{ id: Date.now() + Math.random(), createdAt: Date.now(), ...card }, ...prev];
      saveJSON(KEYS.STICKIES, next);
      return next;
    });
  };

  const handleDeleteSticky = (id) => {
    setStickies((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveJSON(KEYS.STICKIES, next);
      return next;
    });
  };

  const handleAddMistake = (entry) => {
    setMistakes((prev) => {
      const next = [{ id: Date.now() + Math.random(), mastered: false, ...entry }, ...prev];
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  };

  const handleToggleMistake = (id) => {
    setMistakes((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, mastered: !m.mastered } : m));
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  };

  const handleDeleteMistake = (id) => {
    setMistakes((prev) => {
      const next = prev.filter((m) => m.id !== id);
      saveJSON(KEYS.MISTAKES, next);
      return next;
    });
  };

  const handleCycleChapter = (key) => {
    setSyllabusProgress((prev) => {
      const cur = prev[key] || 'pending';
      const nextVal = cur === 'pending' ? 'revised' : cur === 'revised' ? 'ready' : 'pending';
      const next = { ...prev, [key]: nextVal };
      saveJSON(KEYS.SYLLABUS, next);
      return next;
    });
  };

  const handleAddEvalHistory = (item) => {
    setEvalHistory((prev) => {
      const next = [item, ...prev].slice(0, 20);
      saveJSON(KEYS.EVAL_HISTORY, next);
      return next;
    });
  };

  const countdown = useMemo(() => {
    const raw = settings.examDates?.[activePaper];
    if (!raw) return null;
    const target = new Date(`${raw}T14:00:00`);
    const diffMs = target.getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const formatted = target.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return {
      days: days >= 0 ? `${days}d left` : 'Completed',
      formatted,
    };
  }, [settings.examDates, activePaper]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#070b14] text-slate-100">
      {/* Top Header */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0a101d] px-3 py-2.5 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">CA Sarthi 2.0</h1>
                <span className="hidden rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300 sm:inline">
                  ICAI New Scheme
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Personal Deep Mentor & Strict Examiner</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {countdown && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0e1628] px-3 py-1.5 text-xs md:inline-flex"
                title="Click to edit exam dates"
              >
                <Clock className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-slate-300">{activePaper}: {countdown.formatted}</span>
                <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                  {countdown.days}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNoticesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0e1628] px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-500/40 hover:text-white"
            >
              <Bell className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">ICAI Notices</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0e1628] px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:text-white"
              title="Settings & Engine"
            >
              <Settings className="h-4 w-4 text-slate-300" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>

        {/* Paper Selector + Main Workspace Switcher */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {PAPERS.map((p) => {
              const active = activePaper === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setActivePaper(p.key)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {p.short}
                </button>
              );
            })}
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-800/90 bg-[#070b14] p-1">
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
                      ? 'bg-slate-800 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-emerald-400' : ''}`} />
                  <span>{v.label}</span>
                  {v.id === 'vault' && stickies.length + mistakes.length > 0 && (
                    <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      {stickies.length + mistakes.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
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

      <NoticesDrawer open={noticesOpen} onClose={() => setNoticesOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
        onRestored={reloadAllData}
      />
    </div>
  );
}
