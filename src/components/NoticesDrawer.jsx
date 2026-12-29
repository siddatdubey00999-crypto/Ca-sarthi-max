import React, { useEffect, useState } from 'react';
import { X, Bell, ExternalLink, RefreshCw } from 'lucide-react';
import { fetchIcaiNotices } from '../utils/api.js';

export default function NoticesDrawer({ open, onClose }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchIcaiNotices();
      setNotices(data.notices || []);
    } catch {
      setNotices([
        {
          title: 'ICAI BoS Knowledge Portal — CA Foundation (New Scheme)',
          date: 'Official',
          category: 'Portal',
          url: 'https://boslive.icai.org/',
        },
        {
          title: 'ICAI Examination Announcements',
          date: 'Official',
          category: 'Exams',
          url: 'https://www.icai.org/category/examination',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && notices.length === 0) {
      load();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0b1220] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">ICAI Notices & BoS Portal</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {loading && notices.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading latest ICAI announcements...</div>
          ) : (
            notices.map((n, i) => (
              <a
                key={i}
                href={n.url}
                target="_blank"
                rel="noreferrer"
                className="block rounded-xl border border-slate-800 bg-[#080d19] p-3.5 transition hover:border-emerald-500/40"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                    {n.category || 'ICAI'}
                  </span>
                  <span className="text-[11px] text-slate-500">{n.date}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium leading-relaxed text-slate-200">{n.title}</p>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                </div>
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
