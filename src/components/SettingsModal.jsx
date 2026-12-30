import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Calendar,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { checkServerHealth } from '../utils/api.js';
import { exportAllBackup, importAllBackup } from '../utils/storage.js';

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
  onRestored,
  canInstall = false,
  isInstalled = false,
  onInstallApp,
}) {
  const [draft, setDraft] = useState(settings);
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const restoreRef = useRef(null);

  useEffect(() => {
    setDraft(settings);
    if (open) {
      runHealthCheck();
    }
  }, [open, settings]);

  const runHealthCheck = async () => {
    setChecking(true);
    try {
      const res = await checkServerHealth();
      setHealth(res);
    } catch {
      setHealth({ ok: false });
    } finally {
      setChecking(false);
    }
  };

  if (!open) return null;

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        importAllBackup(parsed);
        setStatusMsg('Backup restored successfully! Reloading workspace...');
        setTimeout(() => {
          if (onRestored) onRestored();
          onClose();
        }, 700);
      } catch {
        setStatusMsg('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = () => {
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-3">
      <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-800 bg-[#0b1220] p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-extrabold text-white">CA Sarthi Pro — Settings & App</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Phone App Install Card */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-white">
                    {isInstalled ? 'App Installed on Phone ✓' : 'Install CA Sarthi Pro as Full-Screen App'}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/80">
                    {isInstalled
                      ? 'Standalone full-screen app mode active hai.'
                      : canInstall
                      ? '1 tap mein home screen par asli app ki tarah install karo (bina Chrome bar ke).'
                      : 'Chrome ke upar right 3 dots (⋮) par tap karo → "Install app" ya "Add to Home screen" chuno.'}
                  </p>
                </div>
              </div>
              {canInstall && !isInstalled && onInstallApp && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  Install Now
                </button>
              )}
            </div>
          </div>

          {/* Server Connection Diagnostics */}
          <div className="rounded-xl border border-slate-800 bg-[#080d19] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Cloudflare Server Status
              </span>
              <button
                type="button"
                onClick={runHealthCheck}
                disabled={checking}
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
              >
                <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
            {health?.ok ? (
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {health.googleKeyConfigured
                    ? `Server Google API Key Connected (${health.googleKeyCount} active key)`
                    : 'Server connected, par GEMINI_API_KEY Cloudflare mein set nahi hai!'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Engine: {health.activeDeepModels?.slice(0, 3).join(' → ')} • Thinking: {health.thinkingLevel}
                </div>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{checking ? 'Checking server...' : 'Cloudflare Pages Functions check unavailable (local dev).'}</span>
              </div>
            )}
          </div>

          {/* Model & Intelligence Tier */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Cpu className="h-3.5 w-3.5" />
              AI Professor Intelligence Profile
            </label>
            <select
              value={draft.modelTier}
              onChange={(e) => setDraft({ ...draft, modelTier: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="deep">CA Professor — Gemini Helium (HIGH Thinking • Recommended)</option>
              <option value="analytical">Analytical Engine — Gemini Hydrogen (HIGH Thinking • Maths/Accounts)</option>
              <option value="fast">Quick Revision — Gemini 3.8 Flash (Fast Speed)</option>
            </select>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Automatic failover active: koi model busy ho toh backend khud agle verified model par switch kar dega.
            </p>
          </div>

          {/* Superpowers Toggles */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#080d19] p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Built-in CA Superpowers</div>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-slate-200">
              <span>
                <strong>Python Calculation Verification</strong>
                <span className="block text-[11px] text-slate-400">Paper 1 & 3 ke calculations background mein verify karta hai</span>
              </span>
              <input
                type="checkbox"
                checked={draft.enableCodeExec !== false}
                onChange={(e) => setDraft({ ...draft, enableCodeExec: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-slate-200">
              <span>
                <strong>Live ICAI Web Search Grounding</strong>
                <span className="block text-[11px] text-slate-400">Latest Law amendments, RTP/MTP aur limits verify karta hai</span>
              </span>
              <input
                type="checkbox"
                checked={draft.enableWebSearch !== false}
                onChange={(e) => setDraft({ ...draft, enableWebSearch: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-slate-200">
              <span>
                <strong>Show Deep Thinking Accordion</strong>
                <span className="block text-[11px] text-slate-400">AI ki step-by-step reasoning expand karke dekhne ka option</span>
              </span>
              <input
                type="checkbox"
                checked={draft.showThinking !== false}
                onChange={(e) => setDraft({ ...draft, showThinking: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          </div>

          {/* Exam Dates */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Calendar className="h-3.5 w-3.5" />
              CA Foundation Exam Dates (Editable)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {['Paper 1', 'Paper 2', 'Paper 3', 'Paper 4'].map((pk) => (
                <div key={pk}>
                  <span className="mb-1 block text-[11px] text-slate-400">{pk}</span>
                  <input
                    type="date"
                    value={draft.examDates?.[pk] || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        examDates: { ...(draft.examDates || {}), [pk]: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Data Backup / Restore */}
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Study Data Backup (Chats, Stickies, Mistakes & Syllabus)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={exportAllBackup}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-emerald-500/50 hover:text-white"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                Export Backup
              </button>
              <input
                ref={restoreRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-500/50 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                Restore Backup
              </button>
            </div>
            {statusMsg && <p className="mt-2 text-xs text-emerald-300">{statusMsg}</p>}
          </div>

          {/* Collapsible Optional Override Key */}
          <div className="rounded-xl border border-slate-800/80 bg-[#080d19]/60">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              <span>Advanced: Personal API Key Override (Normally NOT needed)</span>
              {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showAdvanced && (
              <div className="border-t border-slate-800 px-3.5 py-3">
                <input
                  type="password"
                  value={draft.customApiKey || ''}
                  onChange={(e) => setDraft({ ...draft, customApiKey: e.target.value })}
                  placeholder="Leave blank — Cloudflare server key runs automatically"
                  className="w-full rounded-xl border border-slate-700 bg-[#050810] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
