function buildHeaders(customApiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (customApiKey && customApiKey.trim()) {
    headers['x-gemini-key'] = customApiKey.trim();
  }
  return headers;
}

export async function streamChat({
  paperKey,
  mode,
  modelTier,
  enableCodeExec,
  enableWebSearch,
  messages,
  images = [],
  customApiKey = '',
  signal,
  onMeta,
  onThought,
  onDelta,
  onCodeExec,
  onCodeResult,
  onSources,
}) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: buildHeaders(customApiKey),
    signal,
    body: JSON.stringify({
      action: 'chat',
      stream: true,
      paperKey,
      mode,
      modelTier,
      enableCodeExec,
      enableWebSearch,
      messages,
      images: images.map((img) => ({ mimeType: img.mimeType, base64: img.base64 })),
    }),
  });

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || errData.error || `Request failed (${res.status})`);
  }

  // Fallback if server returned plain JSON instead of SSE
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (data.modelUsed && onMeta) onMeta({ model: data.modelUsed, tools: [] });
    if (data.reply && onDelta) onDelta(data.reply);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const handleLine = (rawLine) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return;
    const payloadStr = line.slice(5).trim();
    if (!payloadStr || payloadStr === '[DONE]') return;
    let evt;
    try {
      evt = JSON.parse(payloadStr);
    } catch {
      return;
    }
    if (evt.type === 'meta' && onMeta) onMeta(evt);
    else if (evt.type === 'thought' && onThought) onThought(evt.text);
    else if (evt.type === 'delta' && onDelta) onDelta(evt.text);
    else if (evt.type === 'code_exec' && onCodeExec) onCodeExec(evt);
    else if (evt.type === 'code_result' && onCodeResult) onCodeResult(evt);
    else if (evt.type === 'sources' && onSources) onSources(evt.sources || []);
    else if (evt.type === 'error') {
      throw new Error(evt.message || 'Streaming error occurred.');
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      handleLine(line);
    }
  }
  if (buffer.trim()) handleLine(buffer);
}

export async function evaluateHandwrittenAnswer({
  paperKey,
  questionText,
  maxMarks,
  writtenAnswer,
  images = [],
  customApiKey = '',
}) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: buildHeaders(customApiKey),
    body: JSON.stringify({
      action: 'evaluate',
      paperKey,
      questionText,
      maxMarks,
      writtenAnswer,
      images: images.map((img) => ({ mimeType: img.mimeType, base64: img.base64 })),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.message || data.error || `Evaluation failed (${res.status})`);
  }
  return data;
}

export async function generatePracticeTest({
  paperKey,
  chapter,
  testType,
  count,
  difficulty,
  customApiKey = '',
}) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: buildHeaders(customApiKey),
    body: JSON.stringify({
      action: 'generate_test',
      paperKey,
      chapter,
      testType,
      count,
      difficulty,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.message || data.error || `Test generation failed (${res.status})`);
  }
  return data;
}

export async function fetchIcaiNotices() {
  const res = await fetch('/api/icai-notices');
  if (!res.ok) throw new Error('Unable to load ICAI notices');
  return res.json();
}

export async function checkServerHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}
