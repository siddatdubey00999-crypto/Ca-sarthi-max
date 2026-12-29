import React, { useMemo, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import katex from 'katex';
import { BookmarkPlus, Check, ArrowDown, Sparkles } from 'lucide-react';

marked.setOptions({
  gfm: true,
  breaks: true,
});

const STICKY_STYLES = {
  amber: 'border-amber-500/35 bg-amber-500/10 text-amber-100',
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100',
  sky: 'border-sky-500/35 bg-sky-500/10 text-sky-100',
  rose: 'border-rose-500/35 bg-rose-500/10 text-rose-100',
  violet: 'border-violet-500/35 bg-violet-500/10 text-violet-100',
};

const TAG_STYLES = {
  amber: 'bg-amber-500/20 text-amber-300',
  emerald: 'bg-emerald-500/20 text-emerald-300',
  sky: 'bg-sky-500/20 text-sky-300',
  rose: 'bg-rose-500/20 text-rose-300',
  violet: 'bg-violet-500/20 text-violet-300',
};

function renderMarkdownWithMath(mdText) {
  if (!mdText) return '';
  const mathTokens = [];
  const stash = (expr, displayMode) => {
    const idx = mathTokens.length;
    mathTokens.push({ expr: expr.trim(), displayMode });
    return `%%CAMATH_${idx}%%`;
  };

  // Protect code blocks first so math regex never touches code
  const codeBlocks = [];
  let text = mdText.replace(/```[\s\S]*?```/g, (m) => {
    const idx = codeBlocks.length;
    codeBlocks.push(m);
    return `%%CACODE_${idx}%%`;
  });

  // Display math: $$...$$ and \[...\]
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => stash(expr, true));
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr) => stash(expr, true));

  // Inline math: \(...\) and $...$ (avoid matching currency like $500)
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_, expr) => stash(expr, false));
  text = text.replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (match, expr) => {
    if (/^\d[\d,.\s]*$/.test(expr)) return match;
    return stash(expr, false);
  });

  // Restore code blocks before marked parses them
  text = text.replace(/%%CACODE_(\d+)%%/g, (_, i) => codeBlocks[Number(i)] || '');

  let html = marked.parse(text);
  html = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
  });

  // Wrap tables cleanly for mobile horizontal scrolling
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');

  // Substitute KaTeX safely after sanitization
  html = html.replace(/%%CAMATH_(\d+)%%/g, (_, i) => {
    const token = mathTokens[Number(i)];
    if (!token) return '';
    try {
      return katex.renderToString(token.expr, {
        displayMode: token.displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return token.expr;
    }
  });

  return html;
}

function parseSpecialBlocks(content) {
  if (!content) return { cleanMarkdown: '', stickies: [], flow: null };
  let working = content;
  let stickies = [];
  let flow = null;

  working = working.replace(/```json_stickies\s*([\s\S]*?)```/gi, (_, jsonRaw) => {
    try {
      const parsed = JSON.parse(jsonRaw.trim());
      if (Array.isArray(parsed)) stickies = parsed;
      return '';
    } catch {
      return '';
    }
  });

  working = working.replace(/```json_flow\s*([\s\S]*?)```/gi, (_, jsonRaw) => {
    try {
      const parsed = JSON.parse(jsonRaw.trim());
      if (parsed && Array.isArray(parsed.steps)) flow = parsed;
      return '';
    } catch {
      return '';
    }
  });

  return { cleanMarkdown: working.trim(), stickies, flow };
}

export default function MarkdownView({ content, paperKey, onSaveSticky }) {
  const [savedIds, setSavedIds] = useState({});

  const { html, stickies, flow } = useMemo(() => {
    const parsed = parseSpecialBlocks(content);
    return {
      html: renderMarkdownWithMath(parsed.cleanMarkdown),
      stickies: parsed.stickies,
      flow: parsed.flow,
    };
  }, [content]);

  const handleSaveOne = (card, idx) => {
    if (!onSaveSticky) return;
    onSaveSticky({
      title: card.title || 'Revision Note',
      paper: card.paper || paperKey || 'Paper 1',
      tag: card.tag || 'Revision',
      color: card.color || 'amber',
      points: Array.isArray(card.points) ? card.points : [],
    });
    setSavedIds((prev) => ({ ...prev, [idx]: true }));
  };

  const handleSaveAll = () => {
    stickies.forEach((card, idx) => {
      if (!savedIds[idx]) handleSaveOne(card, idx);
    });
  };

  return (
    <div className="space-y-4">
      {html && <div className="ca-markdown" dangerouslySetInnerHTML={{ __html: html }} />}

      {stickies.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Revision Sticky Cards ({stickies.length})
            </span>
            {onSaveSticky && (
              <button
                type="button"
                onClick={handleSaveAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Save All to Vault
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {stickies.map((card, idx) => {
              const colorKey = STICKY_STYLES[card.color] ? card.color : 'amber';
              const isSaved = Boolean(savedIds[idx]);
              return (
                <div
                  key={idx}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${STICKY_STYLES[colorKey]}`}
                >
                  <div>
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold leading-snug text-white">{card.title}</h4>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${TAG_STYLES[colorKey]}`}>
                        {card.tag || 'Key Point'}
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-100/90">
                      {(card.points || []).map((pt, pIdx) => (
                        <li key={pIdx} className="flex gap-1.5">
                          <span className="mt-0.5 opacity-60">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {onSaveSticky && (
                    <div className="mt-3 flex justify-end border-t border-white/10 pt-2">
                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={() => handleSaveOne(card, idx)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          isSaved
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                      >
                        {isSaved ? <Check className="h-3 w-3" /> : <BookmarkPlus className="h-3 w-3" />}
                        {isSaved ? 'Saved to Vault' : 'Save Card'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {flow && Array.isArray(flow.steps) && flow.steps.length > 0 && (
        <div className="rounded-xl border border-sky-500/25 bg-slate-900/80 p-4">
          <div className="mb-3">
            <h4 className="text-sm font-bold text-sky-300">{flow.title}</h4>
            {flow.subtitle && <p className="text-xs text-slate-400">{flow.subtitle}</p>}
          </div>
          <div className="space-y-2">
            {flow.steps.map((st, idx) => (
              <React.Fragment key={idx}>
                <div className="rounded-lg border border-slate-700/70 bg-slate-800/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                        {st.step || `Step ${idx + 1}`}
                      </span>
                      <span className="text-sm font-semibold text-white">{st.label}</span>
                    </div>
                    {st.highlight && (
                      <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        {st.highlight}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{st.detail}</p>
                </div>
                {idx < flow.steps.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowDown className="h-4 w-4 text-sky-400/70" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
