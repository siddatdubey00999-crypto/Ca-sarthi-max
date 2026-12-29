const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const CURATED_RESOURCES = [
  {
    title: 'ICAI BoS Knowledge Portal — CA Foundation (New Scheme) Study Material, RTPs & MTPs',
    date: 'Official Portal',
    category: 'Study Material',
    url: 'https://boslive.icai.org/',
  },
  {
    title: 'ICAI Examination Department — Announcements, Exam Dates & Admit Cards',
    date: 'Official Portal',
    category: 'Exams',
    url: 'https://www.icai.org/category/examination',
  },
  {
    title: 'ICAI Board of Studies — Important Academic Announcements & Amendments',
    date: 'Official Portal',
    category: 'Amendments',
    url: 'https://www.icai.org/category/bos-announcements',
  },
  {
    title: 'ICAI SSP Portal — Student Registration, Exam Form & Corrections',
    date: 'Student Portal',
    category: 'Portal',
    url: 'https://eservices.icai.org/',
  },
];

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchLiveIcaiLinks() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://www.icai.org/category/bos-announcements', {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CASarthi/2.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const matches = [...html.matchAll(/<a[^>]+href="(https?:\/\/www\.icai\.org\/post\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
    const seen = new Set();
    const items = [];
    for (const m of matches) {
      const url = m[1];
      const title = decodeHtml(m[2]);
      if (!title || title.length < 18 || seen.has(url)) continue;
      seen.add(url);
      const lower = title.toLowerCase();
      const isFoundation = lower.includes('foundation') || lower.includes('exam') || lower.includes('mock') || lower.includes('rtp') || lower.includes('study');
      items.push({
        title,
        url,
        date: isFoundation ? 'ICAI Live' : 'ICAI Notice',
        category: lower.includes('foundation') ? 'Foundation' : lower.includes('exam') ? 'Exam' : 'BoS',
        priority: lower.includes('foundation') ? 1 : 0,
      });
      if (items.length >= 16) break;
    }
    items.sort((a, b) => b.priority - a.priority);
    return items.slice(0, 8).map(({ priority, ...rest }) => rest);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet() {
  const live = await fetchLiveIcaiLinks();
  return new Response(
    JSON.stringify({
      ok: true,
      liveCount: live.length,
      notices: [...live, ...CURATED_RESOURCES],
      fetchedAt: new Date().toISOString(),
    }),
    { status: 200, headers: CORS_HEADERS }
  );
}
