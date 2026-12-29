import { DEFAULT_SETTINGS } from '../data/syllabus.js';

const KEYS = {
  SETTINGS: 'ca_sarthi_v2_settings',
  CHATS: 'ca_sarthi_v2_chats',
  STICKIES: 'ca_sarthi_v2_stickies',
  MISTAKES: 'ca_sarthi_v2_mistakes',
  SYLLABUS: 'ca_sarthi_v2_syllabus',
  EVAL_HISTORY: 'ca_sarthi_v2_evals',
};

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadSettings() {
  const saved = loadJSON(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    examDates: {
      ...DEFAULT_SETTINGS.examDates,
      ...(saved.examDates || {}),
    },
  };
}

export function saveSettings(settings) {
  saveJSON(KEYS.SETTINGS, settings);
}

export function exportAllBackup() {
  const payload = {
    app: 'CA Sarthi 2.0',
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    chats: loadJSON(KEYS.CHATS, {}),
    stickies: loadJSON(KEYS.STICKIES, []),
    mistakes: loadJSON(KEYS.MISTAKES, []),
    syllabus: loadJSON(KEYS.SYLLABUS, {}),
    evalHistory: loadJSON(KEYS.EVAL_HISTORY, []),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ca-sarthi-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importAllBackup(jsonObj) {
  if (!jsonObj || typeof jsonObj !== 'object') {
    throw new Error('Invalid backup file.');
  }
  if (jsonObj.settings) saveSettings(jsonObj.settings);
  if (jsonObj.chats) saveJSON(KEYS.CHATS, jsonObj.chats);
  if (Array.isArray(jsonObj.stickies)) saveJSON(KEYS.STICKIES, jsonObj.stickies);
  if (Array.isArray(jsonObj.mistakes)) saveJSON(KEYS.MISTAKES, jsonObj.mistakes);
  if (jsonObj.syllabus) saveJSON(KEYS.SYLLABUS, jsonObj.syllabus);
  if (Array.isArray(jsonObj.evalHistory)) saveJSON(KEYS.EVAL_HISTORY, jsonObj.evalHistory);
}

export { KEYS };
