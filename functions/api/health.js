const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function parseKeys(raw) {
  return (raw || '')
    .split(/[\n,]/)
    .map((k) => k.trim())
    .filter(Boolean);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context) {
  const env = context.env || {};
  const googleKeys = [
    ...parseKeys(env.GOOGLE_AI_API_KEY),
    ...parseKeys(env.GEMINI_API_KEY).filter((k) => k.startsWith('AIza') || k.startsWith('AQ.')),
  ];
  const hasOpenRouter = Boolean((env.OPENROUTER_API_KEY || '').trim());
  const hasGroq = Boolean((env.GROQ_API_KEY || '').trim());

  const defaultDeep = (env.GEMINI_DEEP_MODELS || 'gemini-helium,gemini-4-hydrogen,gemini-3.8-flash,gemini-3.5-flash-lite')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return new Response(
    JSON.stringify({
      ok: true,
      platform: 'Cloudflare Pages Functions',
      googleKeyConfigured: googleKeys.length > 0,
      googleKeyCount: googleKeys.length,
      backupProviders: {
        openrouter: hasOpenRouter,
        groq: hasGroq,
      },
      activeDeepModels: defaultDeep,
      thinkingLevel: (env.GEMINI_THINKING_LEVEL || 'HIGH').toUpperCase(),
      timestamp: new Date().toISOString(),
    }),
    { status: 200, headers: CORS_HEADERS }
  );
}
