import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Camera,
  FileCheck2,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  BookmarkPlus,
  BookMarked,
  Loader2,
  ChevronDown,
  ChevronUp,
  History,
} from 'lucide-react';
import { compressImageFile } from '../utils/image.js';
import { evaluateHandwrittenAnswer } from '../utils/api.js';
import MarkdownView from './MarkdownView.jsx';

export default function ExaminerWorkspace({
  paperKey,
  settings,
  prefillQuestion,
  onClearPrefill,
  onSaveSticky,
  onSaveMistake,
  evalHistory,
  onAddHistory,
}) {
  const [questionText, setQuestionText] = useState('');
  const [maxMarks, setMaxMarks] = useState('6');
  const [writtenAnswer, setWrittenAnswer] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stageText, setStageText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [metaInfo, setMetaInfo] = useState(null);
  const [showModelAnswer, setShowModelAnswer] = useState(true);
  const [savedMistake, setSavedMistake] = useState(false);
  const [savedSticky, setSavedSticky] = useState(false);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    if (prefillQuestion) {
      setQuestionText(prefillQuestion.question || '');
      if (prefillQuestion.marks) setMaxMarks(String(prefillQuestion.marks));
      setResult(null);
      if (onClearPrefill) onClearPrefill();
    }
  }, [prefillQuestion, onClearPrefill]);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    if (!files.length) return;
    try {
      const compressed = await Promise.all(files.map((f) => compressImageFile(f)));
      setImages((prev) => [...prev, ...compressed].slice(0, 4));
      setErrorMsg('');
    } catch {
      setErrorMsg('Photo upload karne mein dikkat aayi. Kripya clear JPG/PNG photo chunein.');
    } finally {
      e.target.value = '';
    }
  };

  const handleEvaluate = async () => {
    if (images.length === 0 && !writtenAnswer.trim()) {
      setErrorMsg('Kam se kam 1 handwritten answer sheet photo upload karein ya apna answer type karein.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    setSavedMistake(false);
    setSavedSticky(false);
    setStageText(
      images.length > 0
        ? 'Pass 1/2: Handwritten sheet line-by-line read aur Working Notes verify ho rahe hain...'
        : 'Senior ICAI Head Examiner strict marking kar rahe hain...'
    );

    const timer = setTimeout(() => {
      if (images.length > 0) {
        setStageText('Pass 2/2: ICAI Suggested Answers, Keywords & Section Numbers cross-check ho rahe hain...');
      }
    }, 5500);

    try {
      const data = await evaluateHandwrittenAnswer({
        paperKey,
        questionText,
        maxMarks,
        writtenAnswer,
        images,
        customApiKey: settings.customApiKey || '',
      });
      setResult(data.evaluation);
      setMetaInfo({ modelUsed: data.modelUsed, passesCompleted: data.passesCompleted });
      if (onAddHistory) {
        onAddHistory({
          id: Date.now(),
          date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          paper: paperKey,
          chapter: data.evaluation?.chapter || paperKey,
          marksAwarded: data.evaluation?.marksAwarded ?? 0,
          maxMarks: data.evaluation?.maxMarks ?? Number(maxMarks || 6),
          gradeLabel: data.evaluation?.gradeLabel || 'Evaluated',
          evaluation: data.evaluation,
        });
      }
    } catch (err) {
      setErrorMsg(err.message || 'Evaluation fail ho gaya. Kripya dubara try karein.');
    } finally {
      clearTimeout(timer);
      setLoading(false);
      setStageText('');
    }
  };

  const pct =
    result && result.maxMarks > 0
      ? Math.min(100, Math.round((Number(result.marksAwarded) / Number(result.maxMarks)) * 100))
      : 0;

  return (
    <div className="h-full overflow-y-auto px-3 py-4 pb-8 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Upload & Evaluation Card */}
        <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
              <FileCheck2 className="h-5 w-5 text-emerald-400" />
              Strict ICAI Handwritten Examiner
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Active Paper: <span className="font-semibold text-emerald-300">{paperKey}</span> • 2-Pass Faithful OCR + Step-Wise ICAI Marking
            </p>
          </div>

          {/* Direct Camera + Gallery Upload Buttons */}
          <div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleUpload}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={images.length >= 4 || loading}
                className="flex flex-col items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-4 text-center transition hover:bg-emerald-500/15 active:scale-[0.99] disabled:opacity-45"
              >
                <Camera className="mb-1.5 h-6 w-6 text-emerald-400" />
                <span className="text-xs font-bold text-white sm:text-sm">Click Copy Photo</span>
                <span className="mt-0.5 text-[10px] text-emerald-200/80">Open phone camera</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={images.length >= 4 || loading}
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#080d19] px-3 py-4 text-center transition hover:border-sky-500/50 hover:bg-sky-500/5 active:scale-[0.99] disabled:opacity-45"
              >
                <Upload className="mb-1.5 h-6 w-6 text-sky-400" />
                <span className="text-xs font-bold text-white sm:text-sm">
                  Gallery ({images.length}/4)
                </span>
                <span className="mt-0.5 text-[10px] text-slate-400">Up to 4 answer sheets</span>
              </button>
            </div>

            {images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {images.map((img, i) => (
                  <div key={i} className="relative">
                    <img
                      src={img.previewUrl}
                      alt={`Page ${i + 1}`}
                      className="h-24 w-20 rounded-xl border border-slate-700 object-cover"
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      P{i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 p-0.5 text-white shadow"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Question (Optional — sheet par likha ho toh auto-detect hoga)
              </label>
              <textarea
                rows={2}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="e.g., Mr. A entered into a contract with B (a minor)..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Max Marks</label>
              <input
                type="number"
                min="1"
                max="30"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Typed Answer */}
          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Or Type Your Answer (Optional if photos uploaded)
            </label>
            <textarea
              rows={2}
              value={writtenAnswer}
              onChange={(e) => setWrittenAnswer(e.target.value)}
              placeholder="Write Provision of Law, Facts & Analysis, Conclusion..."
              className="w-full rounded-xl border border-slate-700/80 bg-[#080d19] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-slate-400">
              {loading ? stageText : 'Wrong section numbers & missing Working Notes/narrations deduct marks.'}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={handleEvaluate}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking Sheet...
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4" />
                  Check Sheet Strictly (ICAI)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Evaluation Scorecard */}
        {result && (
          <div className="space-y-4 rounded-2xl border border-emerald-500/35 bg-[#0c1322] p-4 shadow-xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    {result.gradeLabel || 'Evaluated'}
                  </span>
                  <span className="text-xs text-slate-400">{result.chapter}</span>
                  {metaInfo?.passesCompleted === 2 && (
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-300">
                      2-Pass Verified
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">{result.examinerVerdict}</p>
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5">
                <div className="text-2xl font-extrabold text-emerald-300">
                  {result.marksAwarded}{' '}
                  <span className="text-sm font-medium text-slate-400">/ {result.maxMarks}</span>
                </div>
                <div className="text-[11px] font-semibold text-emerald-200/80">{pct}% Score</div>
              </div>
            </div>

            {/* Step-wise Breakdown */}
            {Array.isArray(result.stepBreakdown) && result.stepBreakdown.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Step-Wise ICAI Marking Breakdown
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full min-w-[440px] text-left text-xs">
                    <thead className="bg-slate-900/90 text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5">Criterion / Step</th>
                        <th className="px-3 py-2.5 text-center">Marks</th>
                        <th className="px-3 py-2.5">Examiner Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {result.stepBreakdown.map((step, i) => (
                        <tr key={i} className="bg-[#090f1c]">
                          <td className="px-3 py-2.5 font-semibold text-white">{step.criterion}</td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-300">
                            {step.awarded}/{step.max}
                          </td>
                          <td className="px-3 py-2.5 text-slate-300">{step.remark}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Keywords */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-[#080d19] p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Keywords Found ({result.keywordsFound?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(result.keywordsFound || []).length > 0 ? (
                    result.keywordsFound.map((kw, i) => (
                      <span key={i} className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-200">
                        {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">None detected</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#080d19] p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-300">
                  <XCircle className="h-3.5 w-3.5" />
                  Missing Mandatory Keywords ({result.keywordsMissing?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(result.keywordsMissing || []).length > 0 ? (
                    result.keywordsMissing.map((kw, i) => (
                      <span key={i} className="rounded-md bg-rose-500/15 px-2 py-0.5 text-xs text-rose-200">
                        {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-400">All major keywords covered!</span>
                  )}
                </div>
              </div>
            </div>

            {Array.isArray(result.redPenErrors) && result.redPenErrors.length > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3.5">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-300">
                  Red-Pen Deductions & Errors
                </h4>
                <ul className="space-y-1.5 text-xs text-rose-100/90">
                  {result.redPenErrors.map((err, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-rose-400">✕</span>
                      <span>{err}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quick Save Actions */}
            <div className="flex flex-wrap gap-2">
              {result.mistakeNote && onSaveMistake && (
                <button
                  type="button"
                  disabled={savedMistake}
                  onClick={() => {
                    onSaveMistake({
                      paper: result.paper || paperKey,
                      title: result.mistakeNote.title || result.chapter,
                      mistake: result.mistakeNote.mistake,
                      correction: result.mistakeNote.correction,
                    });
                    setSavedMistake(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
                >
                  <BookMarked className="h-3.5 w-3.5" />
                  {savedMistake ? 'Saved to Mistake Book ✓' : 'Save to Mistake Book'}
                </button>
              )}
              {result.stickyTakeaway && onSaveSticky && (
                <button
                  type="button"
                  disabled={savedSticky}
                  onClick={() => {
                    onSaveSticky({
                      paper: result.paper || paperKey,
                      title: result.stickyTakeaway.title || result.chapter,
                      tag: result.stickyTakeaway.tag || 'Examiner Tip',
                      color: 'amber',
                      points: result.stickyTakeaway.points || [],
                    });
                    setSavedSticky(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-60"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {savedSticky ? 'Saved Sticky Card ✓' : 'Save Sticky Card'}
                </button>
              )}
            </div>

            {/* Full ICAI Model Answer */}
            {result.icaiModelAnswer && (
              <div className="rounded-xl border border-slate-800 bg-[#080d19]">
                <button
                  type="button"
                  onClick={() => setShowModelAnswer((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300"
                >
                  <span>Full-Marks ICAI Suggested Model Answer</span>
                  {showModelAnswer ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {showModelAnswer && (
                  <div className="border-t border-slate-800 px-3.5 py-4 sm:px-4">
                    <MarkdownView content={result.icaiModelAnswer} paperKey={paperKey} />
                  </div>
                )}
              </div>
            )}

            {metaInfo?.modelUsed && (
              <div className="text-right font-mono text-[11px] text-slate-500">
                Evaluated by {metaInfo.modelUsed}
              </div>
            )}
          </div>
        )}

        {/* Recent Evaluations History */}
        {evalHistory && evalHistory.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#0c1322] p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <History className="h-3.5 w-3.5" />
              Recent Evaluated Sheets ({evalHistory.length})
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {evalHistory.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setResult(item.evaluation)}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080d19] px-3.5 py-2.5 text-left transition hover:border-emerald-500/40"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-white">{item.chapter}</div>
                    <div className="text-[11px] text-slate-400">
                      {item.paper} • {item.date}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                    {item.marksAwarded}/{item.maxMarks}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
