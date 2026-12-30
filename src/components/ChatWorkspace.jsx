import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Send,
  Square,
  ImagePlus,
  X,
  Trash2,
  Copy,
  Check,
  Brain,
  ChevronDown,
  ChevronUp,
  Terminal,
  Globe,
  Sparkles,
  AlertCircle,
  Zap,
  StickyNote,
  Table2,
  GitBranch,
  Calculator,
  Scale,
  ShieldAlert,
  BookOpen,
} from 'lucide-react';
import { CHAT_MODES, PAPERS } from '../data/syllabus.js';
import { compressImageFile } from '../utils/image.js';
import { streamChat } from '../utils/api.js';
import MarkdownView from './MarkdownView.jsx';

const MODE_ICONS = {
  chat: Sparkles,
  explain_exam: BookOpen,
  sticky_notes: StickyNote,
  comparison: Table2,
  flowchart: GitBranch,
  calc_trick: Calculator,
  case_study: Scale,
  trap_alert: ShieldAlert,
};

const MessageBubble = memo(function MessageBubble({
  msg,
  paperKey,
  showThinking,
  isLastAssistant,
  isStreamingGlobal,
  onSaveSticky,
  onQuickFollowUp,
}) {
  const [copied, setCopied] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);

  if (msg.role === 'user') {
    const modeMeta = msg.mode && msg.mode !== 'chat' ? CHAT_MODES.find((m) => m.id === msg.mode) : null;
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-gradient-to-br from-emerald-600 to-emerald-700 px-3.5 py-2.5 text-sm text-white shadow-md sm:max-w-[75%] sm:px-4 sm:py-3">
          {modeMeta && (
            <div className="mb-1 inline-flex items-center gap-1 rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-100">
              <Zap className="h-2.5 w-2.5" />
              {modeMeta.short || modeMeta.label}
            </div>
          )}
          {msg.previews && msg.previews.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {msg.previews.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt="Attachment"
                  className="h-20 w-20 rounded-lg border border-white/25 object-cover"
                />
              ))}
            </div>
          )}
          {!msg.previews && msg.imagesCount > 0 && (
            <div className="mb-1.5 text-[11px] font-medium text-emerald-100/80">
              [{msg.imagesCount} photo attached]
            </div>
          )}
          <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
        </div>
      </div>
    );
  }

  const showThoughtPanel = Boolean(msg.thought) && showThinking;

  const handleCopy = () => {
    navigator.clipboard?.writeText(msg.content || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex justify-start">
      <div className="w-full min-w-0 rounded-2xl border border-slate-800/90 bg-[#0c1322] p-3.5 shadow-lg sm:p-5">
        {/* Thinking Trace Accordion */}
        {showThoughtPanel && (
          <div className="mb-3 rounded-xl border border-violet-500/25 bg-violet-500/5">
            <button
              type="button"
              onClick={() => setThoughtOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-violet-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Brain className={`h-3.5 w-3.5 ${msg.streaming && !msg.content ? 'animate-pulse' : ''}`} />
                {msg.streaming && !msg.content
                  ? 'CA Professor deeply analyze kar rahe hain...'
                  : 'Deep Thinking Process'}
              </span>
              {thoughtOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {thoughtOpen && (
              <div className="max-h-56 overflow-y-auto whitespace-pre-wrap border-t border-violet-500/20 px-3 py-2.5 text-xs leading-relaxed text-violet-200/80">
                {msg.thought}
              </div>
            )}
          </div>
        )}

        {/* Python Code Verification Badge */}
        {msg.codeLogs && msg.codeLogs.length > 0 && (
          <div className="mb-3 rounded-xl border border-sky-500/25 bg-sky-500/5">
            <button
              type="button"
              onClick={() => setCodeOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-sky-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" />
                Calculation Verified via Python Engine ✓
              </span>
              {codeOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {codeOpen && (
              <div className="space-y-2 border-t border-sky-500/20 p-3 font-mono text-[11px]">
                {msg.codeLogs.map((log, i) => (
                  <pre key={i} className="overflow-x-auto rounded-lg bg-[#050810] p-2.5 text-slate-200">
                    {log.type === 'code' ? `# ${log.language}\n${log.text}` : `Output:\n${log.text}`}
                  </pre>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Main Professor Answer */}
        {msg.content ? (
          <MarkdownView
            content={msg.content}
            paperKey={paperKey}
            onSaveSticky={onSaveSticky}
            isStreaming={Boolean(msg.streaming)}
          />
        ) : (
          <div className="flex items-center gap-2.5 py-2 text-xs text-slate-300">
            <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            <span>ICAI New Scheme rules, tables & calculations verify ho rahe hain...</span>
          </div>
        )}

        {/* Web Grounding Sources */}
        {msg.sources && msg.sources.length > 0 && (
          <div className="mt-4 border-t border-slate-800/80 pt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Globe className="h-3 w-3 text-emerald-400" />
              Verified ICAI / Web Sources
            </div>
            <div className="flex flex-wrap gap-1.5">
              {msg.sources.map((src, i) => (
                <a
                  key={i}
                  href={src.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="max-w-[230px] truncate rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-sky-300 transition hover:border-sky-400/50 hover:text-sky-200"
                >
                  {src.title}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* 1-Tap Pro Power Follow-Ups on Latest Completed Answer */}
        {isLastAssistant && !msg.streaming && !isStreamingGlobal && msg.content && msg.content.length > 120 && (
          <div className="mt-3.5 border-t border-slate-800/70 pt-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              1-Tap Extra Mastery on This Topic
            </div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() =>
                  onQuickFollowUp(
                    'sticky_notes',
                    'Upar wale topic par 5 ultra-sharp ICAI exam revision sticky notes cards bana do.'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <StickyNote className="h-3 w-3" />
                Sticky Deck
              </button>
              <button
                type="button"
                onClick={() =>
                  onQuickFollowUp(
                    'comparison',
                    'Is topic se related ICAI exam-ready 8-row Distinction Table bana do.'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                <Table2 className="h-3 w-3" />
                Distinction Table
              </button>
              <button
                type="button"
                onClick={() =>
                  onQuickFollowUp(
                    'flowchart',
                    'Is topic ko solve / apply karne ka step-by-step Visual Flowchart bana do.'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20"
              >
                <GitBranch className="h-3 w-3" />
                Flowchart
              </button>
              <button
                type="button"
                onClick={() =>
                  onQuickFollowUp(
                    'trap_alert',
                    'Is topic mein ICAI RTP/MTP/PYQ ke saare exam traps table format mein batao.'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20"
              >
                <ShieldAlert className="h-3 w-3" />
                ICAI Traps
              </button>
              {paperKey === 'Paper 3' && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickFollowUp(
                      'calc_trick',
                      'Is topic ke numericals 30 second mein solve karne ki 12-digit calculator button sequence trick batao.'
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/20"
                >
                  <Calculator className="h-3 w-3" />
                  12-Digit Calc
                </button>
              )}
              {paperKey === 'Paper 2' && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickFollowUp(
                      'case_study',
                      'Is topic par ek 6-mark ICAI Case Study do aur 3-Step Provision-Analysis-Conclusion model answer likho.'
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20"
                >
                  <Scale className="h-3 w-3" />
                  6-Mark Case Study
                </button>
              )}
            </div>
          </div>
        )}

        {/* Footer Meta & Copy Bar */}
        {!msg.streaming && msg.content && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px] text-slate-500">
            <div className="flex flex-wrap items-center gap-1.5">
              {msg.model && (
                <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-emerald-400/90">
                  {msg.model}
                </span>
              )}
              {msg.tools?.includes('google_search') && (
                <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] text-sky-400">
                  Search Grounded
                </span>
              )}
              {msg.tools?.includes('code_execution') && (
                <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] text-amber-400">
                  Math Verified
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

export default function ChatWorkspace({
  paperKey,
  messages,
  onUpdateMessages,
  settings,
  onSaveSticky,
  prefillPrompt,
  onClearPrefill,
}) {
  const [mode, setMode] = useState('chat');
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);
  const feedRef = useRef(null);
  const endRef = useRef(null);
  const stickToBottomRef = useRef(true);

  const activePaper = PAPERS.find((p) => p.key === paperKey) || PAPERS[0];
  const activeModeObj = CHAT_MODES.find((m) => m.id === mode) || CHAT_MODES[0];
  const ActiveModeIcon = MODE_ICONS[mode] || Sparkles;

  useEffect(() => {
    if (prefillPrompt) {
      if (prefillPrompt.mode) setMode(prefillPrompt.mode);
      setInput(prefillPrompt.text || '');
      if (onClearPrefill) onClearPrefill();
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [prefillPrompt, onClearPrefill]);

  // Auto-grow textarea smoothly without layout thrash
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  // Keep bottom scroll smart: scroll when user is near bottom or sends new message
  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 140;
  };

  useEffect(() => {
    if (stickToBottomRef.current) {
      endRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth', block: 'end' });
    }
  }, [messages.length, isStreaming]);

  const handleImagePick = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - attachedImages.length);
    if (!files.length) return;
    try {
      const processed = await Promise.all(files.map((f) => compressImageFile(f)));
      setAttachedImages((prev) => [...prev, ...processed].slice(0, 4));
    } catch {
      setErrorMsg('Photo process karne mein dikkat aayi. Kripya JPG/PNG select karein.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);
  };

  const sendMessage = useCallback(
    async (overrideText = null, overrideMode = null) => {
      const textToSend = (overrideText !== null ? overrideText : input).trim();
      const modeToUse = overrideMode || mode;
      if ((!textToSend && attachedImages.length === 0) || isStreaming) return;

      setErrorMsg('');
      setModeSheetOpen(false);
      stickToBottomRef.current = true;

      const imagesSnapshot = [...attachedImages];
      const userMsg = {
        id: `${Date.now()}_u`,
        role: 'user',
        content: textToSend || 'Please analyze the attached image(s) in complete ICAI exam detail.',
        mode: modeToUse,
        imagesCount: imagesSnapshot.length,
        previews: imagesSnapshot.map((i) => i.previewUrl),
      };

      const assistantId = `${Date.now()}_a`;
      const assistantStub = {
        id: assistantId,
        role: 'assistant',
        content: '',
        thought: '',
        model: '',
        tools: [],
        codeLogs: [],
        sources: [],
        streaming: true,
      };

      const nextHistory = [...messages, userMsg];
      onUpdateMessages([...nextHistory, assistantStub], { persist: true });

      setInput('');
      setAttachedImages([]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let accText = '';
      let accThought = '';
      let metaModel = '';
      let metaTools = [];
      let codeLogs = [];
      let webSources = [];

      // Throttle streaming UI updates to ~85ms so mobile CPU stays butter-smooth (ZERO HANG!)
      let flushTimer = null;
      const flushAssistant = (stillStreaming = true, shouldPersist = false) => {
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        onUpdateMessages(
          [
            ...nextHistory,
            {
              id: assistantId,
              role: 'assistant',
              content: accText,
              thought: accThought,
              model: metaModel,
              tools: metaTools,
              codeLogs: [...codeLogs],
              sources: [...webSources],
              streaming: stillStreaming,
            },
          ],
          { persist: shouldPersist }
        );
      };

      const scheduleFlush = () => {
        if (!flushTimer) {
          flushTimer = setTimeout(() => {
            flushAssistant(true, false);
          }, 85);
        }
      };

      try {
        await streamChat({
          paperKey,
          mode: modeToUse,
          modelTier: settings.modelTier || 'deep',
          enableCodeExec: settings.enableCodeExec !== false,
          enableWebSearch: settings.enableWebSearch !== false,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          images: imagesSnapshot,
          customApiKey: settings.customApiKey || '',
          signal: controller.signal,
          onMeta: (m) => {
            metaModel = m.model || '';
            metaTools = m.tools || [];
            flushAssistant(true, false);
          },
          onThought: (t) => {
            accThought += t;
            scheduleFlush();
          },
          onDelta: (d) => {
            accText += d;
            scheduleFlush();
          },
          onCodeExec: (c) => {
            codeLogs.push({ type: 'code', language: c.language, text: c.code });
            flushAssistant(true, false);
          },
          onCodeResult: (r) => {
            codeLogs.push({ type: 'result', outcome: r.outcome, text: r.output });
            flushAssistant(true, false);
          },
          onSources: (s) => {
            webSources = s;
            flushAssistant(true, false);
          },
        });
        flushAssistant(false, true);
      } catch (err) {
        if (flushTimer) clearTimeout(flushTimer);
        if (err.name === 'AbortError') {
          flushAssistant(false, true);
        } else {
          setErrorMsg(err.message || 'Response aane mein dikkat aayi. Dubara try karein.');
          if (!accText) {
            onUpdateMessages(nextHistory, { persist: true });
          } else {
            flushAssistant(false, true);
          }
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [input, mode, attachedImages, isStreaming, messages, onUpdateMessages, paperKey, settings]
  );

  const handleQuickFollowUp = useCallback(
    (nextMode, promptText) => {
      setMode(nextMode);
      sendMessage(promptText, nextMode);
    },
    [sendMessage]
  );

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Scrollable Chat Feed */}
      <div
        ref={feedRef}
        onScroll={handleFeedScroll}
        className="flex-1 overflow-y-auto px-3 py-3.5 sm:px-6 sm:py-5"
      >
        <div className="mx-auto max-w-4xl space-y-4">
          {messages.length === 0 ? (
            <div className="py-3 sm:py-8">
              <div className="mb-5 text-center">
                <div className="mx-auto mb-2.5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/20 to-sky-500/15 text-emerald-400 shadow-lg shadow-emerald-500/10">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                  {activePaper.title}
                </h2>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  {activePaper.type} • Senior ICAI Professor + Auto Sticky Cards & Tables
                </p>
              </div>

              {/* 4 Smart Quick Starters for This Paper */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                {activePaper.quickPrompts.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMode(qp.mode);
                      sendMessage(qp.text, qp.mode);
                    }}
                    className="group rounded-2xl border border-slate-800/90 bg-[#0c1322] p-3.5 text-left transition hover:border-emerald-500/45 hover:bg-[#10192d] active:scale-[0.99]"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-emerald-300 group-hover:text-emerald-200">
                        {qp.label}
                      </span>
                      <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {CHAT_MODES.find((m) => m.id === qp.mode)?.short || 'Professor'}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">{qp.text}</p>
                  </button>
                ))}
              </div>

              {/* Quick Preview of Pro Power Modes */}
              <div className="mt-5 rounded-2xl border border-slate-800/80 bg-[#0a101d] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    8 Built-in ICAI Professor Modes
                  </span>
                  <button
                    type="button"
                    onClick={() => setModeSheetOpen(true)}
                    className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    View All →
                  </button>
                </div>
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {CHAT_MODES.map((m) => {
                    const Icon = MODE_ICONS[m.id] || Sparkles;
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-500 text-slate-950'
                            : 'border border-slate-800 bg-[#0e1628] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {m.short || m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                paperKey={paperKey}
                showThinking={settings.showThinking !== false}
                isLastAssistant={msg.id === lastAssistantId}
                isStreamingGlobal={isStreaming}
                onSaveSticky={onSaveSticky}
                onQuickFollowUp={handleQuickFollowUp}
              />
            ))
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div className="flex-1 leading-relaxed">{errorMsg}</div>
              <button type="button" onClick={() => setErrorMsg('')} className="text-rose-300 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <div ref={endRef} className="h-1" />
        </div>
      </div>

      {/* Pro Mode Selector Bottom Sheet / Popover */}
      {modeSheetOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
          onClick={() => setModeSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-800 bg-[#0b1220] p-4 shadow-2xl sm:rounded-2xl sm:p-5"
          >
            <div className="mb-3.5 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                  <Zap className="h-4 w-4 text-emerald-400" />
                  Select CA Professor Power Mode
                </h3>
                <p className="text-[11px] text-slate-400">
                  Har mode ICAI New Scheme ke hisaab se full depth mein answer deta hai
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModeSheetOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHAT_MODES.map((m) => {
                const Icon = MODE_ICONS[m.id] || Sparkles;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      setModeSheetOpen(false);
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : 'border-slate-800 bg-[#080d19] hover:border-slate-700'
                    }`}
                  >
                    <div className="mb-1 flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                        <Icon className={`h-3.5 w-3.5 ${active ? 'text-emerald-300' : 'text-emerald-400'}`} />
                        {m.label}
                      </span>
                      {m.badge && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {m.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug text-slate-400">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Locked Bottom Input Composer — ALWAYS Visible, Zero Scroll Required */}
      <div className="shrink-0 border-t border-slate-800/90 bg-[#090f1d] px-2.5 pb-2 pt-2 sm:px-6 sm:py-2.5">
        <div className="mx-auto max-w-4xl">
          {/* Sleek Mode Pill + Clear Chat Action Row */}
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setModeSheetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <ActiveModeIcon className="h-3 w-3" />
              <span>Mode: {activeModeObj.label}</span>
              <ChevronUp className="h-3 w-3 opacity-80" />
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                disabled={isStreaming}
                onClick={() => onUpdateMessages([], { persist: true })}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-rose-300 disabled:opacity-40"
                title="Clear this paper's chat"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {attachedImages.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {attachedImages.map((img, i) => (
                <div key={i} className="relative">
                  <img
                    src={img.previewUrl}
                    alt={img.name}
                    className="h-14 w-14 rounded-lg border border-slate-700 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachedImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 p-0.5 text-white shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-1.5 rounded-2xl border border-slate-700/90 bg-[#0e1628] p-1.5 focus-within:border-emerald-500/70 sm:gap-2 sm:p-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={attachedImages.length >= 4 || isStreaming}
              className="shrink-0 rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-emerald-300 disabled:opacity-40"
              title="Upload question / textbook photo (max 4)"
            >
              <ImagePlus className="h-5 w-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Ask ${activePaper.short} doubt or paste ICAI question...`}
              className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim() && attachedImages.length === 0}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-35 sm:px-4"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
