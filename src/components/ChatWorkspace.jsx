import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import { CHAT_MODES, PAPERS } from '../data/syllabus.js';
import { compressImageFile } from '../utils/image.js';
import { streamChat } from '../utils/api.js';
import MarkdownView from './MarkdownView.jsx';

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
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [openThoughts, setOpenThoughts] = useState({});
  const [openCode, setOpenCode] = useState({});

  const fileInputRef = useRef(null);
  const abortRef = useRef(null);
  const endRef = useRef(null);

  const activePaper = PAPERS.find((p) => p.key === paperKey) || PAPERS[0];

  useEffect(() => {
    if (prefillPrompt) {
      if (prefillPrompt.mode) setMode(prefillPrompt.mode);
      setInput(prefillPrompt.text || '');
      if (onClearPrefill) onClearPrefill();
    }
  }, [prefillPrompt, onClearPrefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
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

  const sendMessage = async (overrideText = null, overrideMode = null) => {
    const textToSend = (overrideText !== null ? overrideText : input).trim();
    const modeToUse = overrideMode || mode;
    if ((!textToSend && attachedImages.length === 0) || isStreaming) return;

    setErrorMsg('');
    const imagesSnapshot = [...attachedImages];
    const userMsg = {
      id: Date.now() + '_u',
      role: 'user',
      content: textToSend || 'Please analyze the attached image(s) carefully.',
      mode: modeToUse,
      imagesCount: imagesSnapshot.length,
      previews: imagesSnapshot.map((i) => i.previewUrl),
    };

    const assistantId = Date.now() + '_a';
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
    onUpdateMessages([...nextHistory, assistantStub]);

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

    const syncAssistant = (stillStreaming = true) => {
      onUpdateMessages([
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
      ]);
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
          syncAssistant(true);
        },
        onThought: (t) => {
          accThought += t;
          syncAssistant(true);
        },
        onDelta: (d) => {
          accText += d;
          syncAssistant(true);
        },
        onCodeExec: (c) => {
          codeLogs.push({ type: 'code', language: c.language, text: c.code });
          syncAssistant(true);
        },
        onCodeResult: (r) => {
          codeLogs.push({ type: 'result', outcome: r.outcome, text: r.output });
          syncAssistant(true);
        },
        onSources: (s) => {
          webSources = s;
          syncAssistant(true);
        },
      });
      syncAssistant(false);
    } catch (err) {
      if (err.name === 'AbortError') {
        syncAssistant(false);
      } else {
        setErrorMsg(err.message || 'Response aane mein dikkat aayi.');
        // Remove empty stub on error
        if (!accText) {
          onUpdateMessages(nextHistory);
        } else {
          syncAssistant(false);
        }
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleCopy = (msg) => {
    navigator.clipboard?.writeText(msg.content || '');
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Mode Selector Ribbon */}
      <div className="border-b border-slate-800/80 bg-[#0a101d]/90 px-3 py-2.5 backdrop-blur">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CHAT_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                title={m.desc}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/30'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!isStreaming) onUpdateMessages([]);
              }}
              className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300"
              title="Clear this paper's chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {messages.length === 0 ? (
            <div className="py-6 sm:py-10">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-white sm:text-2xl">{activePaper.title}</h2>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  {activePaper.type} • Deep HIGH Thinking + Live Verification Ready
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activePaper.quickPrompts.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMode(qp.mode);
                      sendMessage(qp.text, qp.mode);
                    }}
                    className="group rounded-xl border border-slate-800 bg-[#0d1424] p-4 text-left transition hover:border-emerald-500/40 hover:bg-[#111b30]"
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-sm font-semibold text-emerald-300 group-hover:text-emerald-200">
                        {qp.label}
                      </span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-400">
                        {CHAT_MODES.find((m) => m.id === qp.mode)?.label || 'Mentor'}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">{qp.text}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-emerald-600/90 px-4 py-3 text-sm text-white shadow-md sm:max-w-[75%]">
                      {msg.previews && msg.previews.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {msg.previews.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt="Attachment"
                              className="h-20 w-20 rounded-lg border border-white/20 object-cover"
                            />
                          ))}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                );
              }

              const showThoughtPanel = Boolean(msg.thought) && settings.showThinking !== false;
              const isThoughtExpanded = Boolean(openThoughts[msg.id]);
              const isCodeExpanded = Boolean(openCode[msg.id]);

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="w-full rounded-2xl border border-slate-800/90 bg-[#0c1322] p-4 shadow-lg sm:p-5">
                    {/* Thinking Trace Accordion */}
                    {showThoughtPanel && (
                      <div className="mb-3 rounded-xl border border-violet-500/25 bg-violet-500/5">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenThoughts((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-violet-300"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Brain className={`h-3.5 w-3.5 ${msg.streaming && !msg.content ? 'animate-pulse' : ''}`} />
                            {msg.streaming && !msg.content
                              ? 'CA Sarthi deeply analyze kar raha hai...'
                              : 'Deep Thinking Process'}
                          </span>
                          {isThoughtExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {isThoughtExpanded && (
                          <div className="border-t border-violet-500/20 px-3 py-2.5 text-xs leading-relaxed text-violet-200/80 whitespace-pre-wrap max-h-60 overflow-y-auto">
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
                          onClick={() =>
                            setOpenCode((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-sky-300"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Terminal className="h-3.5 w-3.5" />
                            Calculation Verified via Python Engine ✓
                          </span>
                          {isCodeExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {isCodeExpanded && (
                          <div className="space-y-2 border-t border-sky-500/20 p-3 font-mono text-[11px]">
                            {msg.codeLogs.map((log, i) => (
                              <pre
                                key={i}
                                className="overflow-x-auto rounded-lg bg-[#050810] p-2.5 text-slate-200"
                              >
                                {log.type === 'code' ? `# ${log.language}\n${log.text}` : `Output:\n${log.text}`}
                              </pre>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Main Answer */}
                    {msg.content ? (
                      <MarkdownView
                        content={msg.content}
                        paperKey={paperKey}
                        onSaveSticky={onSaveSticky}
                      />
                    ) : (
                      <div className="flex items-center gap-2 py-2 text-xs text-slate-400">
                        <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                        <span>ICAI New Scheme rules & concepts verify ho rahe hain...</span>
                      </div>
                    )}

                    {/* Web Grounding Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4 border-t border-slate-800/80 pt-3">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <Globe className="h-3 w-3 text-emerald-400" />
                          Verified Web Sources
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="max-w-[240px] truncate rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-sky-300 transition hover:border-sky-400/50 hover:text-sky-200"
                            >
                              {src.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Footer Meta Bar */}
                    {!msg.streaming && msg.content && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5 text-[11px] text-slate-500">
                        <div className="flex flex-wrap items-center gap-2">
                          {msg.model && (
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-emerald-400/90">
                              {msg.model}
                            </span>
                          )}
                          {msg.tools?.includes('google_search') && (
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-sky-400">
                              Search Grounded
                            </span>
                          )}
                          {msg.tools?.includes('code_execution') && (
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-amber-400">
                              Math Engine
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        >
                          {copiedId === msg.id ? (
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
            })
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
          <div ref={endRef} />
        </div>
      </div>

      {/* Input Composer */}
      <div className="border-t border-slate-800/80 bg-[#0a101d] p-3 sm:px-6">
        <div className="mx-auto max-w-4xl">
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

          <div className="flex items-end gap-2 rounded-2xl border border-slate-700/80 bg-[#0e1628] p-2 focus-within:border-emerald-500/60">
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
              className="rounded-xl p-2.5 text-slate-400 transition hover:bg-slate-800 hover:text-emerald-300 disabled:opacity-40"
              title="Upload question / textbook photo (max 4)"
            >
              <ImagePlus className="h-5 w-5" />
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Ask ${activePaper.short} doubt (${CHAT_MODES.find((m) => m.id === mode)?.label})...`}
              className="max-h-36 flex-1 resize-none bg-transparent py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim() && attachedImages.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
