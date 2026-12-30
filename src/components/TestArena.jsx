import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  Play,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookMarked,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { PAPERS } from '../data/syllabus.js';
import { generatePracticeTest } from '../utils/api.js';
import MarkdownView from './MarkdownView.jsx';

export default function TestArena({ paperKey, settings, onSaveMistake, onJumpToExaminer }) {
  const activePaper = PAPERS.find((p) => p.key === paperKey) || PAPERS[0];
  const isMcqPaper = paperKey === 'Paper 3' || paperKey === 'Paper 4';

  const [chapter, setChapter] = useState('Full Syllabus (High-Weightage Mix)');
  const [testType, setTestType] = useState(isMcqPaper ? 'mcq' : 'subjective');
  const [count, setCount] = useState(isMcqPaper ? 10 : 4);
  const [difficulty, setDifficulty] = useState('ICAI Exam Standard (RTP + MTP Mix)');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [testData, setTestData] = useState(null);
  const [modelUsed, setModelUsed] = useState('');

  // MCQ runner state
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [savedWrongCount, setSavedWrongCount] = useState(0);

  // Subjective outline reveals
  const [revealedOutlines, setRevealedOutlines] = useState({});

  useEffect(() => {
    setTestType(isMcqPaper ? 'mcq' : 'subjective');
    setCount(isMcqPaper ? 10 : 4);
    setChapter('Full Syllabus (High-Weightage Mix)');
    setTestData(null);
    setSubmitted(false);
    setAnswers({});
    setErrorMsg('');
  }, [paperKey, isMcqPaper]);

  useEffect(() => {
    if (!testData || testType !== 'mcq' || submitted || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setSubmitted(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [testData, testType, submitted, secondsLeft]);

  const handleStartTest = async () => {
    setLoading(true);
    setErrorMsg('');
    setSubmitted(false);
    setAnswers({});
    setSavedWrongCount(0);
    setRevealedOutlines({});
    try {
      const data = await generatePracticeTest({
        paperKey,
        chapter,
        testType,
        count,
        difficulty,
        customApiKey: settings.customApiKey || '',
      });
      setTestData(data.test);
      setModelUsed(data.modelUsed || '');
      if (testType === 'mcq') {
        const qCount = data.test?.questions?.length || count;
        setSecondsLeft(qCount * 75); // 1.25 min per MCQ (realistic ICAI pace)
      }
    } catch (err) {
      setErrorMsg(err.message || 'Test generate karne mein dikkat aayi.');
    } finally {
      setLoading(false);
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Compute ICAI +1 / -0.25 score
  const mcqStats = (() => {
    if (!testData || testType !== 'mcq' || !Array.isArray(testData.questions)) return null;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    const wrongList = [];
    for (const q of testData.questions) {
      const picked = answers[q.id];
      if (picked === undefined) {
        skipped++;
      } else if (picked === q.correctIndex) {
        correct++;
      } else {
        wrong++;
        wrongList.push(q);
      }
    }
    const netScore = Math.round((correct * 1 - wrong * 0.25) * 100) / 100;
    const total = testData.questions.length;
    const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;
    return { correct, wrong, skipped, netScore, total, accuracy, wrongList };
  })();

  const handleSaveAllWrong = () => {
    if (!mcqStats || !onSaveMistake) return;
    mcqStats.wrongList.forEach((q) => {
      onSaveMistake({
        paper: paperKey,
        title: q.chapterTag || testData.chapter || paperKey,
        mistake: `MCQ Wrong: ${q.question}`,
        correction: `Correct: ${q.options?.[q.correctIndex] || ''} — ${q.explanation}${q.trick ? ` | Trick: ${q.trick}` : ''}`,
      });
    });
    setSavedWrongCount(mcqStats.wrongList.length);
  };

  return (
    <div className="h-full overflow-y-auto px-3 py-4 pb-8 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Config Panel */}
        {!testData && (
          <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <ClipboardList className="h-5 w-5 text-emerald-400" />
              ICAI Exam Test Arena — {activePaper.title}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {testType === 'mcq'
                ? 'Authentic ICAI +1 / -0.25 negative marking, countdown timer & 12-digit calculator shortcuts.'
                : 'Authentic ICAI Case Studies & Practical Problems — jump straight to 2-Pass Examiner to grade your sheet!'}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Chapter / Scope</label>
                <select
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Full Syllabus (High-Weightage Mix)">Full Syllabus (High-Weightage Mix)</option>
                  {activePaper.chapters.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Format</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTestType('mcq');
                      setCount(10);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      testType === 'mcq'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700/80 bg-[#080d19] text-slate-400 hover:text-white'
                    }`}
                  >
                    MCQ (+1 / -0.25)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTestType('subjective');
                      setCount(4);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      testType === 'subjective'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700/80 bg-[#080d19] text-slate-400 hover:text-white'
                    }`}
                  >
                    Subjective / Case Study
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Number of Questions</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {testType === 'mcq'
                    ? [5, 10, 15, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} MCQs ({Math.round((n * 75) / 60)} mins)
                        </option>
                      ))
                    : [2, 4, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} Subjective Questions
                        </option>
                      ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Difficulty Level</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Concept Builder (Clear Basics)">Concept Builder (Clear Basics)</option>
                  <option value="ICAI Exam Standard (RTP + MTP Mix)">ICAI Exam Standard (RTP + MTP Mix)</option>
                  <option value="Ranker Challenge (Tricky PYQ Traps)">Ranker Challenge (Tricky PYQ Traps)</option>
                </select>
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={handleStartTest}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparing Verified ICAI Paper...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Generate & Start Test
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Active MCQ Test */}
        {testData && testType === 'mcq' && (
          <div className="space-y-4">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0c1322]/95 px-4 py-3 backdrop-blur">
              <div>
                <h3 className="text-sm font-bold text-white">{testData.title}</h3>
                <p className="text-xs text-slate-400">
                  Answered {Object.keys(answers).length}/{testData.questions?.length || 0} • +1 / -0.25 Marking
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {!submitted && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-bold text-amber-300">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTimer(secondsLeft)}
                  </span>
                )}
                {!submitted ? (
                  <button
                    type="button"
                    onClick={() => setSubmitted(true)}
                    className="rounded-xl bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Submit Test
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTestData(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    New Test
                  </button>
                )}
              </div>
            </div>

            {submitted && mcqStats && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[#080d19]/80 p-3 text-center">
                    <div className="text-xl font-extrabold text-emerald-300">
                      {mcqStats.netScore} / {mcqStats.total}
                    </div>
                    <div className="text-[11px] text-slate-400">ICAI Net Score</div>
                  </div>
                  <div className="rounded-xl bg-[#080d19]/80 p-3 text-center">
                    <div className="text-xl font-extrabold text-sky-300">{mcqStats.accuracy}%</div>
                    <div className="text-[11px] text-slate-400">Accuracy</div>
                  </div>
                  <div className="rounded-xl bg-[#080d19]/80 p-3 text-center">
                    <div className="text-xl font-extrabold text-emerald-400">{mcqStats.correct}</div>
                    <div className="text-[11px] text-slate-400">Correct (+1)</div>
                  </div>
                  <div className="rounded-xl bg-[#080d19]/80 p-3 text-center">
                    <div className="text-xl font-extrabold text-rose-400">{mcqStats.wrong}</div>
                    <div className="text-[11px] text-slate-400">Wrong (-0.25)</div>
                  </div>
                </div>
                {mcqStats.wrongList.length > 0 && onSaveMistake && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={savedWrongCount > 0}
                      onClick={handleSaveAllWrong}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                    >
                      <BookMarked className="h-3.5 w-3.5" />
                      {savedWrongCount > 0
                        ? `Saved ${savedWrongCount} Wrong MCQs to Mistake Notebook ✓`
                        : `Save ${mcqStats.wrongList.length} Wrong MCQ(s) to Mistake Notebook`}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-4">
              {(testData.questions || []).map((q, idx) => {
                const picked = answers[q.id];
                return (
                  <div key={q.id || idx} className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4 sm:p-5">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-emerald-300">
                        Q{idx + 1}
                      </span>
                      {q.chapterTag && (
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] text-slate-400">
                          {q.chapterTag}
                        </span>
                      )}
                    </div>
                    <div className="mb-3 text-sm font-medium text-white">
                      <MarkdownView content={q.question} paperKey={paperKey} />
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(q.options || []).map((opt, optIdx) => {
                        const isPicked = picked === optIdx;
                        const isRight = q.correctIndex === optIdx;
                        let style =
                          'border-slate-800 bg-[#080d19] text-slate-200 hover:border-slate-600';
                        if (!submitted && isPicked) {
                          style = 'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                        } else if (submitted && isRight) {
                          style = 'border-emerald-500 bg-emerald-500/20 text-emerald-100';
                        } else if (submitted && isPicked && !isRight) {
                          style = 'border-rose-500 bg-rose-500/20 text-rose-100';
                        }
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={submitted}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${style}`}
                          >
                            <span className="mt-0.5 font-mono font-bold opacity-75">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span className="flex-1">{opt}</span>
                            {submitted && isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                            {submitted && isPicked && !isRight && (
                              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {submitted && (
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-[#080d19] p-3 text-xs">
                        <div className="text-slate-200">
                          <span className="font-bold text-emerald-300">Explanation: </span>
                          {q.explanation}
                        </div>
                        {q.trick && (
                          <div className="flex items-start gap-1.5 text-amber-200">
                            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                            <span>
                              <strong>Shortcut / Hook:</strong> {q.trick}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Subjective Practice Test */}
        {testData && testType === 'subjective' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0c1322] px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-white">{testData.title}</h3>
                <p className="text-xs text-slate-400">
                  Total Marks: {testData.totalMarks || '—'} • Time: {testData.durationMinutes || 45} mins
                  {modelUsed ? ` • ${modelUsed}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestData(null)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Paper
              </button>
            </div>

            {(testData.questions || []).map((q, idx) => {
              const isOpen = Boolean(revealedOutlines[q.id || idx]);
              return (
                <div key={q.id || idx} className="rounded-2xl border border-slate-800 bg-[#0c1322] p-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                        Q{idx + 1} • {q.marks} Marks
                      </span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {q.type}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{q.topic}</span>
                  </div>

                  <div className="my-3 text-sm leading-relaxed text-white">
                    <MarkdownView content={q.question} paperKey={paperKey} />
                  </div>

                  {Array.isArray(q.hintKeywords) && q.hintKeywords.length > 0 && (
                    <div className="mb-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-400">Hint Keywords:</span>
                      {q.hintKeywords.map((kw, i) => (
                        <span key={i} className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-300">
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedOutlines((prev) => ({
                          ...prev,
                          [q.id || idx]: !prev[q.id || idx],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      {isOpen ? 'Hide ICAI Outline' : 'Show ICAI Suggested Outline'}
                    </button>

                    {onJumpToExaminer && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToExaminer({
                            question: q.question,
                            marks: q.marks,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        Write & Check in Examiner
                      </button>
                    )}
                  </div>

                  {isOpen && q.icaiSuggestedOutline && (
                    <div className="mt-3 rounded-xl border border-emerald-500/25 bg-[#080d19] p-3.5 text-xs text-slate-200">
                      <MarkdownView content={q.icaiSuggestedOutline} paperKey={paperKey} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
