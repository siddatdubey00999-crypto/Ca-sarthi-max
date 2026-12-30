import React, { useState } from 'react';
import {
  StickyNote,
  BookMarked,
  ListChecks,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Sparkles,
  Search,
  MessageSquare,
} from 'lucide-react';
import { PAPERS } from '../data/syllabus.js';

const COLOR_MAP = {
  amber: 'border-amber-500/35 bg-amber-500/10',
  emerald: 'border-emerald-500/35 bg-emerald-500/10',
  sky: 'border-sky-500/35 bg-sky-500/10',
  rose: 'border-rose-500/35 bg-rose-500/10',
  violet: 'border-violet-500/35 bg-violet-500/10',
};

const SYLLABUS_STATES = [
  { id: 'pending', label: 'Not Started', cls: 'border-slate-700 bg-slate-900 text-slate-400' },
  { id: 'revised', label: '1st Revision', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
  { id: 'ready', label: 'Exam Ready ✓', cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' },
];

export default function StudyVault({
  stickies,
  onAddSticky,
  onDeleteSticky,
  mistakes,
  onToggleMistakeMastered,
  onDeleteMistake,
  syllabusProgress,
  onCycleChapterStatus,
  onAskChapterInMentor,
}) {
  const [subTab, setSubTab] = useState('stickies');
  const [filterPaper, setFilterPaper] = useState('All');
  const [search, setSearch] = useState('');

  // Manual sticky form
  const [addingNote, setAddingNote] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [notePaper, setNotePaper] = useState('Paper 1');
  const [noteColor, setNoteColor] = useState('amber');
  const [notePoints, setNotePoints] = useState('');

  const handleCreateManualSticky = (e) => {
    e.preventDefault();
    if (!noteTitle.trim() || !notePoints.trim()) return;
    onAddSticky({
      title: noteTitle.trim(),
      paper: notePaper,
      tag: 'Personal Note',
      color: noteColor,
      points: notePoints
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setNoteTitle('');
    setNotePoints('');
    setAddingNote(false);
  };

  const filteredStickies = stickies.filter((s) => {
    const matchPaper = filterPaper === 'All' || s.paper === filterPaper;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (s.title || '').toLowerCase().includes(q) ||
      (s.points || []).some((p) => p.toLowerCase().includes(q));
    return matchPaper && matchSearch;
  });

  const filteredMistakes = mistakes.filter((m) => {
    const matchPaper = filterPaper === 'All' || m.paper === filterPaper;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (m.title || '').toLowerCase().includes(q) ||
      (m.mistake || '').toLowerCase().includes(q) ||
      (m.correction || '').toLowerCase().includes(q);
    return matchPaper && matchSearch;
  });

  return (
    <div className="h-full overflow-y-auto px-3 py-4 pb-8 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-800 bg-[#0c1322] p-1">
            <button
              type="button"
              onClick={() => setSubTab('stickies')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                subTab === 'stickies' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" />
              Sticky Notes ({stickies.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('mistakes')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                subTab === 'mistakes' ? 'bg-rose-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              Mistake Book ({mistakes.filter((m) => !m.mastered).length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('syllabus')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                subTab === 'syllabus' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Syllabus Tracker
            </button>
          </div>

          {subTab !== 'syllabus' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-40 rounded-xl border border-slate-800 bg-[#0c1322] py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:w-52"
                />
              </div>
              <select
                value={filterPaper}
                onChange={(e) => setFilterPaper(e.target.value)}
                className="rounded-xl border border-slate-800 bg-[#0c1322] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                <option value="All">All Papers</option>
                {PAPERS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.short}
                  </option>
                ))}
              </select>
              {subTab === 'stickies' && (
                <button
                  type="button"
                  onClick={() => setAddingNote((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Note
                </button>
              )}
            </div>
          )}
        </div>

        {/* STICKY NOTES TAB */}
        {subTab === 'stickies' && (
          <div className="space-y-4">
            {addingNote && (
              <form
                onSubmit={handleCreateManualSticky}
                className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#0c1322] p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Card Title (e.g., Section 138 Time Limits)"
                    className="rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none sm:col-span-1"
                  />
                  <select
                    value={notePaper}
                    onChange={(e) => setNotePaper(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    {PAPERS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.short}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    {Object.keys(COLOR_MAP).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNoteColor(c)}
                        className={`h-7 w-7 rounded-full border-2 capitalize ${COLOR_MAP[c]} ${
                          noteColor === c ? 'ring-2 ring-white' : 'opacity-60'
                        }`}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={notePoints}
                  onChange={(e) => setNotePoints(e.target.value)}
                  placeholder="Write each key point on a new line..."
                  className="w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingNote(false)}
                    className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                  >
                    Save Sticky Card
                  </button>
                </div>
              </form>
            )}

            {filteredStickies.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-10 text-center">
                <Sparkles className="mx-auto mb-2 h-8 w-8 text-amber-400/70" />
                <p className="text-sm font-semibold text-white">No Sticky Notes Yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Deep Mentor mein <strong>Sticky Notes</strong> mode use karo ya Examiner feedback se 1-click mein cards save karo.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredStickies.map((card) => (
                  <div
                    key={card.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                      COLOR_MAP[card.color] || COLOR_MAP.amber
                    }`}
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-white">{card.title}</h4>
                        <button
                          type="button"
                          onClick={() => onDeleteSticky(card.id)}
                          className="text-slate-400 transition hover:text-rose-300"
                          title="Delete card"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mb-2.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300/80">
                        <span>{card.paper}</span>
                        <span>•</span>
                        <span>{card.tag || 'Revision'}</span>
                      </div>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-slate-100/90">
                        {(card.points || []).map((pt, i) => (
                          <li key={i} className="flex gap-1.5">
                            <span className="opacity-60">•</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MISTAKE NOTEBOOK TAB */}
        {subTab === 'mistakes' && (
          <div className="space-y-3">
            {filteredMistakes.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-10 text-center">
                <BookMarked className="mx-auto mb-2 h-8 w-8 text-rose-400/70" />
                <p className="text-sm font-semibold text-white">Mistake Notebook is Clean!</p>
                <p className="mt-1 text-xs text-slate-400">
                  Jab bhi Examiner ya MCQ Test mein koi galti nikle, use 1-click mein yahan save karo aur exam se pehle revise karo.
                </p>
              </div>
            ) : (
              filteredMistakes.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 transition ${
                    m.mastered
                      ? 'border-emerald-500/25 bg-emerald-500/5 opacity-75'
                      : 'border-rose-500/25 bg-[#0c1322]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                        {m.paper}
                      </span>
                      <h4 className="mt-1.5 text-sm font-bold text-white">{m.title}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleMistakeMastered(m.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          m.mastered
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-300 hover:bg-emerald-500/20 hover:text-emerald-300'
                        }`}
                      >
                        {m.mastered ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                        {m.mastered ? 'Mastered' : 'Mark Mastered'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMistake(m.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-rose-500/10 p-3 text-xs text-rose-100">
                      <div className="mb-1 text-[10px] font-bold uppercase text-rose-300">What Went Wrong</div>
                      {m.mistake}
                    </div>
                    <div className="rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-100">
                      <div className="mb-1 text-[10px] font-bold uppercase text-emerald-300">Exact ICAI Rule / Fix</div>
                      {m.correction}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* SYLLABUS REVISION TRACKER TAB */}
        {subTab === 'syllabus' && (
          <div className="space-y-5">
            {PAPERS.map((paper) => {
              const total = paper.chapters.length;
              const readyCount = paper.chapters.filter(
                (ch) => syllabusProgress[`${paper.key}::${ch}`] === 'ready'
              ).length;
              const revisedCount = paper.chapters.filter(
                (ch) => syllabusProgress[`${paper.key}::${ch}`] === 'revised'
              ).length;
              const pct = Math.round(((readyCount + revisedCount * 0.5) / total) * 100);

              return (
                <div key={paper.key} className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">{paper.title}</h3>
                      <p className="text-xs text-slate-400">
                        {readyCount}/{total} Exam Ready • {revisedCount} in 1st Revision
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-300">{pct}% Mastery</span>
                  </div>
                  <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="space-y-2">
                    {paper.chapters.map((ch) => {
                      const key = `${paper.key}::${ch}`;
                      const curId = syllabusProgress[key] || 'pending';
                      const stateMeta = SYLLABUS_STATES.find((s) => s.id === curId) || SYLLABUS_STATES[0];
                      return (
                        <div
                          key={ch}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#080d19] px-3.5 py-2.5"
                        >
                          <span className="flex-1 text-xs font-medium text-slate-200">{ch}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onCycleChapterStatus(key)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${stateMeta.cls}`}
                              title="Tap to update status"
                            >
                              {stateMeta.label}
                            </button>
                            <button
                              type="button"
                              onClick={() => onAskChapterInMentor(paper.key, ch)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:border-sky-400/50 hover:text-sky-200"
                              title="Study this chapter with Deep Mentor"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Study
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
