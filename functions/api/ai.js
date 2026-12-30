import {
  buildChatSystemPrompt,
  buildExaminerPrompt,
  buildOcrPassPrompt,
  buildTestGeneratorPrompt,
} from '../../lib/prompts.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, x-gemini-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const JSON_HEADERS = {
  ...CORS_HEADERS,
  'Content-Type': 'application/json; charset=utf-8',
};

const SSE_HEADERS = {
  ...CORS_HEADERS,
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
};

function parseList(raw, fallback) {
  if (!raw || !String(raw).trim()) return fallback;
  const arr = String(raw)
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return arr.length > 0 ? arr : fallback;
}

function resolveGoogleKeys(env, req) {
  const keys = [];
  const addKeys = (raw) => {
    for (const k of parseList(raw, [])) {
      if (!keys.includes(k)) keys.push(k);
    }
  };
  addKeys(env.GOOGLE_AI_API_KEY);
  for (const k of parseList(env.GEMINI_API_KEY, [])) {
    if ((k.startsWith('AIza') || k.startsWith('AQ.')) && !keys.includes(k)) {
      keys.push(k);
    }
  }
  const userKey = (req.headers.get('x-gemini-key') || '').trim();
  if (userKey && !keys.includes(userKey)) {
    keys.push(userKey);
  }
  return keys;
}

function getModelPlan(env, modelTier) {
  const defaultThinking = (env.GEMINI_THINKING_LEVEL || 'HIGH').trim().toUpperCase();

  if (modelTier === 'analytical') {
    return {
      models: parseList(env.GEMINI_ANALYTICAL_MODELS, [
        'gemini-4-hydrogen',
        'gemini-helium',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
      ]),
      thinkingLevel: defaultThinking,
    };
  }

  if (modelTier === 'fast') {
    return {
      models: parseList(env.GEMINI_FAST_MODELS, [
        'gemini-3.8-flash',
        'gemini-helium',
        'gemini-3.5-flash-lite',
      ]),
      thinkingLevel: 'MEDIUM',
    };
  }

  if (modelTier === 'examiner') {
    return {
      models: parseList(env.GEMINI_EXAMINER_MODELS, [
        'gemini-helium',
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
      ]),
      thinkingLevel: defaultThinking,
    };
  }

  // Default: 'deep' (Maximum Depth & Quality for CA Sarthi)
  return {
    models: parseList(env.GEMINI_DEEP_MODELS, [
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]),
    thinkingLevel: defaultThinking,
  };
}

function buildToolsForChat({ paperKey, mode, enableCodeExec, enableWebSearch, lastUserText }) {
  const textLower = (lastUserText || '').toLowerCase();
  const asksLatest =
    /latest|amendment|2025|2026|2027|rtp|mtp|icai|notification|recent|current|new scheme|update|circular|limit|threshold/i.test(
      textLower
    );

  // Structured custom JSON card modes work cleanest without external tools interfering with fenced JSON
  if (mode === 'sticky_notes' || mode === 'flowchart') {
    return [];
  }

  const wantsMath =
    enableCodeExec && (paperKey === 'Paper 1' || paperKey === 'Paper 3' || mode === 'calc_trick');
  const wantsSearch =
    enableWebSearch && (asksLatest || paperKey === 'Paper 2' || paperKey === 'Paper 4');

  const tools = [];
  if (wantsMath) tools.push({ code_execution: {} });
  if (wantsSearch) tools.push({ google_search: {} });
  return tools;
}

function buildGeminiPayload({ contents, systemInstruction, jsonMode, temperature, thinkingLevel, tools, maxTokens = 16384 }) {
  const generationConfig = {
    temperature,
    maxOutputTokens: maxTokens,
    ...(jsonMode && { responseMimeType: 'application/json' }),
    ...(thinkingLevel && {
      thinkingConfig: {
        thinkingLevel,
        includeThoughts: !jsonMode,
      },
    }),
  };

  return {
    contents,
    generationConfig,
    ...(systemInstruction && {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
    }),
    ...(tools && tools.length > 0 && { tools }),
  };
}

function buildConfigLadder(thinkingLevel, tools) {
  const ladder = [];
  if (tools.length > 1 && thinkingLevel) {
    ladder.push({ thinkingLevel, tools, maxTokens: 16384 });
    ladder.push({ thinkingLevel, tools: [tools[0]], maxTokens: 16384 });
    ladder.push({ thinkingLevel, tools: [], maxTokens: 16384 });
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 8192 });
  } else if (tools.length === 1 && thinkingLevel) {
    ladder.push({ thinkingLevel, tools, maxTokens: 16384 });
    ladder.push({ thinkingLevel, tools: [], maxTokens: 16384 });
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 8192 });
  } else if (thinkingLevel) {
    ladder.push({ thinkingLevel, tools: [], maxTokens: 16384 });
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 8192 });
  } else if (tools.length > 0) {
    ladder.push({ thinkingLevel: null, tools, maxTokens: 16384 });
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 8192 });
  } else {
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 16384 });
    ladder.push({ thinkingLevel: null, tools: [], maxTokens: 8192 });
  }
  return ladder;
}

// Non-streaming Gemini call with multi-key + model + config ladder failover
async function callGeminiJsonOrText({
  keys,
  models,
  contents,
  systemInstruction,
  jsonMode = false,
  temperature = 0.2,
  thinkingLevel = null,
  tools = [],
}) {
  const errors = [];
  const ladder = buildConfigLadder(thinkingLevel, tools);

  for (const model of models) {
    for (const apiKey of keys) {
      let skipKeyForModel = false;
      for (const cfg of ladder) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const payload = buildGeminiPayload({
          contents,
          systemInstruction,
          jsonMode,
          temperature,
          thinkingLevel: cfg.thinkingLevel,
          tools: cfg.tools,
          maxTokens: cfg.maxTokens || 8192,
        });

        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify(payload),
          });

          const rawText = await res.text();
          let data = {};
          try {
            data = JSON.parse(rawText);
          } catch {
            data = {};
          }

          if (!res.ok) {
            const msg = data?.error?.message || `HTTP ${res.status}`;
            errors.push(`${model}: ${msg}`);
            if (res.status === 400) {
              // Config/tool/thinking mismatch — try next step in ladder
              continue;
            }
            if (res.status === 429) {
              // Quota on this key — try next key
              skipKeyForModel = true;
              break;
            }
            // 401/403/404/5xx -> move to next model
            skipKeyForModel = true;
            break;
          }

          const parts = data?.candidates?.[0]?.content?.parts || [];
          const text = parts
            .filter((p) => !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('')
            .trim();

          if (!text) {
            errors.push(`${model}: Empty response`);
            continue;
          }

          return {
            text,
            modelUsed: cfg.thinkingLevel ? `${model} (${cfg.thinkingLevel.toLowerCase()})` : model,
          };
        } catch (err) {
          errors.push(`${model}: ${err.message || 'Network error'}`);
          skipKeyForModel = true;
          break;
        }
      }
      if (!skipKeyForModel) break;
    }
  }

  throw new Error(errors.slice(0, 3).join(' | ') || 'All Gemini models failed.');
}

// Optional text fallback (Groq / OpenRouter) if user configures backup keys in Cloudflare
async function callBackupProvider({ env, systemInstruction, messages, jsonMode = false }) {
  const groqKey = (env.GROQ_API_KEY || '').trim();
  const openRouterKey = (env.OPENROUTER_API_KEY || '').trim();

  const providers = [];
  if (groqKey) {
    providers.push({
      name: 'Groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      key: groqKey,
      model: (env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim(),
      headers: {},
    });
  }
  if (openRouterKey) {
    providers.push({
      name: 'OpenRouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      key: openRouterKey,
      model: (env.OPENROUTER_MODEL || 'deepseek/deepseek-r1:free').trim(),
      headers: {
        'HTTP-Referer': 'https://ca-sarthi.pages.dev',
        'X-Title': 'CA Sarthi 2.0',
      },
    });
  }

  const chatMessages = [
    { role: 'system', content: systemInstruction },
    ...messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content || '',
    })),
  ];

  for (const p of providers) {
    try {
      const res = await fetch(p.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${p.key}`,
          ...p.headers,
        },
        body: JSON.stringify({
          model: p.model,
          messages: chatMessages,
          temperature: jsonMode ? 0.2 : 0.35,
          ...(jsonMode && p.name === 'Groq' ? { response_format: { type: 'json_object' } } : {}),
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) {
        return { text, modelUsed: `${p.model} (${p.name} backup)` };
      }
    } catch {
      continue;
    }
  }
  return null;
}

// Open upstream SSE stream with full failover BEFORE responding to client
async function openGeminiStream({ keys, models, contents, systemInstruction, temperature, thinkingLevel, tools }) {
  const errors = [];
  const ladder = buildConfigLadder(thinkingLevel, tools);

  for (const model of models) {
    for (const apiKey of keys) {
      let moveNextKey = false;
      for (const cfg of ladder) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
        const payload = buildGeminiPayload({
          contents,
          systemInstruction,
          jsonMode: false,
          temperature,
          thinkingLevel: cfg.thinkingLevel,
          tools: cfg.tools,
          maxTokens: cfg.maxTokens || 8192,
        });

        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify(payload),
          });

          if (!res.ok || !res.body) {
            const rawErr = await res.text().catch(() => '');
            let errMsg = `HTTP ${res.status}`;
            try {
              const parsed = JSON.parse(rawErr);
              errMsg = parsed?.error?.message || errMsg;
            } catch {
              // ignore
            }
            errors.push(`${model}: ${errMsg}`);
            if (res.status === 400) {
              continue; // step down config ladder
            }
            moveNextKey = true;
            break;
          }

          return {
            upstreamBody: res.body,
            modelUsed: cfg.thinkingLevel ? `${model} (${cfg.thinkingLevel.toLowerCase()})` : model,
            activeTools: cfg.tools.map((t) => Object.keys(t)[0]),
          };
        } catch (err) {
          errors.push(`${model}: ${err.message || 'Network error'}`);
          moveNextKey = true;
          break;
        }
      }
      if (!moveNextKey) break;
    }
  }

  throw new Error(errors.slice(0, 3).join(' | ') || 'All Gemini models failed.');
}

function createClientSseStream({ upstreamBody, modelUsed, activeTools }) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const sendEvent = (controller, obj) => {
    controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
  };

  return new ReadableStream({
    async start(controller) {
      sendEvent(controller, {
        type: 'meta',
        model: modelUsed,
        tools: activeTools,
      });

      const reader = upstreamBody.getReader();
      let buffer = '';
      const collectedSources = new Map();

      const processLine = (rawLine) => {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) return;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === '[DONE]') return;

        let chunk;
        try {
          chunk = JSON.parse(jsonStr);
        } catch {
          return;
        }

        const candidate = chunk?.candidates?.[0];
        if (!candidate) return;

        const parts = candidate?.content?.parts || [];
        for (const part of parts) {
          if (part.thought && typeof part.text === 'string' && part.text) {
            sendEvent(controller, { type: 'thought', text: part.text });
          } else if (!part.thought && typeof part.text === 'string' && part.text) {
            sendEvent(controller, { type: 'delta', text: part.text });
          } else if (part.executableCode?.code) {
            sendEvent(controller, {
              type: 'code_exec',
              language: part.executableCode.language || 'PYTHON',
              code: part.executableCode.code,
            });
          } else if (part.codeExecutionResult?.output) {
            sendEvent(controller, {
              type: 'code_result',
              outcome: part.codeExecutionResult.outcome || 'OUTCOME_OK',
              output: part.codeExecutionResult.output,
            });
          }
        }

        const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
        for (const gc of groundingChunks) {
          const web = gc?.web;
          if (web?.uri && !collectedSources.has(web.uri)) {
            collectedSources.set(web.uri, {
              title: web.title || web.uri,
              uri: web.uri,
            });
          }
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            processLine(line);
          }
        }
        if (buffer.trim()) {
          processLine(buffer);
        }
        if (collectedSources.size > 0) {
          sendEvent(controller, {
            type: 'sources',
            sources: Array.from(collectedSources.values()).slice(0, 6),
          });
        }
        sendEvent(controller, { type: 'done' });
      } catch (err) {
        sendEvent(controller, {
          type: 'error',
          message: err.message || 'Stream interrupted.',
        });
      } finally {
        controller.close();
      }
    },
  });
}

function safeParseJson(raw) {
  let cleaned = String(raw || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    // Extract outermost JSON object
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      const sliced = cleaned.slice(first, last + 1).replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(sliced);
    }
    throw new Error('AI returned unreadable JSON format. Please try again.');
  }
}

function normalizeEvaluation(evalObj) {
  if (!evalObj || typeof evalObj !== 'object') return evalObj;
  if (Array.isArray(evalObj.stepBreakdown) && evalObj.stepBreakdown.length > 0) {
    const sumAwarded = evalObj.stepBreakdown.reduce((acc, s) => acc + (Number(s.awarded) || 0), 0);
    const sumMax = evalObj.stepBreakdown.reduce((acc, s) => acc + (Number(s.max) || 0), 0);
    if (sumMax > 0) {
      evalObj.marksAwarded = Math.round(sumAwarded * 2) / 2;
      evalObj.maxMarks = Math.round(sumMax * 2) / 2;
    }
  }
  return evalObj;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const keys = resolveGoogleKeys(env || {}, request);
    const body = await request.json().catch(() => ({}));
    const {
      action = 'chat',
      paperKey = 'Paper 2',
      mode = 'chat',
      modelTier = 'deep',
      stream = true,
      enableCodeExec = true,
      enableWebSearch = true,
    } = body;

    if (keys.length === 0 && !(env?.GROQ_API_KEY || env?.OPENROUTER_API_KEY)) {
      return new Response(
        JSON.stringify({
          error: 'MISSING_API_KEY',
          message:
            'Server par GOOGLE_AI_API_KEY set nahi hai. Cloudflare Pages -> Settings -> Environment Variables mein GOOGLE_AI_API_KEY add karke redeploy karein.',
        }),
        { status: 400, headers: JSON_HEADERS }
      );
    }

    // ==================== ACTION 1: 2-PASS STRICT ICAI EXAMINER ====================
    if (action === 'evaluate') {
      if (keys.length === 0) {
        return new Response(
          JSON.stringify({
            error: 'MISSING_API_KEY',
            message: 'Handwritten answer sheet checking ke liye GOOGLE_AI_API_KEY zaroori hai.',
          }),
          { status: 400, headers: JSON_HEADERS }
        );
      }

      const { questionText = '', maxMarks = '', writtenAnswer = '', images = [] } = body;
      const plan = getModelPlan(env || {}, 'examiner');

      let ocrTranscript = '';
      let passCount = 1;

      // PASS 1: Dedicated Faithful OCR pass when handwritten sheet images are uploaded
      if (images.length > 0) {
        try {
          const ocrParts = [
            {
              text: `Read and transcribe all ${images.length} handwritten CA Foundation (${paperKey}) answer sheet image(s) verbatim.`,
            },
          ];
          for (const img of images.slice(0, 4)) {
            if (img?.base64 && img?.mimeType) {
              ocrParts.push({
                inlineData: { mimeType: img.mimeType, data: img.base64 },
              });
            }
          }
          const ocrResult = await callGeminiJsonOrText({
            keys,
            models: plan.models,
            contents: [{ role: 'user', parts: ocrParts }],
            systemInstruction: buildOcrPassPrompt(paperKey),
            jsonMode: false,
            temperature: 0.1,
            thinkingLevel: null,
          });
          ocrTranscript = ocrResult.text;
          passCount = 2;
        } catch {
          // Graceful fallback: proceed straight to visual grading pass
          ocrTranscript = '';
        }
      }

      // PASS 2: Senior ICAI Head Examiner Strict Grading (HIGH Thinking)
      const evalParts = [];
      let userPrompt =
        'Evaluate this CA Foundation answer strictly as a Senior ICAI Head Examiner and return ONLY the required JSON object.';
      if (questionText) userPrompt += `\n\nQuestion:\n${questionText}`;
      if (maxMarks) userPrompt += `\nMaximum Marks: ${maxMarks}`;
      if (writtenAnswer) userPrompt += `\n\nStudent Written Answer:\n${writtenAnswer}`;
      if (images.length > 0) {
        userPrompt += `\n\n${images.length} handwritten answer sheet image(s) attached below.`;
      }
      evalParts.push({ text: userPrompt });

      for (const img of images.slice(0, 4)) {
        if (img?.base64 && img?.mimeType) {
          evalParts.push({
            inlineData: { mimeType: img.mimeType, data: img.base64 },
          });
        }
      }

      const systemInstruction = buildExaminerPrompt(paperKey, questionText, maxMarks, ocrTranscript);
      const result = await callGeminiJsonOrText({
        keys,
        models: plan.models,
        contents: [{ role: 'user', parts: evalParts }],
        systemInstruction,
        jsonMode: true,
        temperature: 0.15,
        thinkingLevel: plan.thinkingLevel,
      });

      const evaluation = normalizeEvaluation(safeParseJson(result.text));
      return new Response(
        JSON.stringify({
          ok: true,
          evaluation,
          modelUsed: result.modelUsed,
          passesCompleted: passCount,
        }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    // ==================== ACTION 2: ICAI TEST ARENA GENERATOR ====================
    if (action === 'generate_test') {
      const systemInstruction = buildTestGeneratorPrompt(body);
      const plan = getModelPlan(env || {}, paperKey === 'Paper 3' ? 'analytical' : 'deep');
      const promptMsg =
        'Generate the verified ICAI New Scheme CA Foundation test JSON now. Double-check every formula, calculation, and legal provision before setting correctIndex.';

      try {
        if (keys.length === 0) throw new Error('No Google key');
        const result = await callGeminiJsonOrText({
          keys,
          models: plan.models,
          contents: [{ role: 'user', parts: [{ text: promptMsg }] }],
          systemInstruction,
          jsonMode: true,
          temperature: 0.3,
          thinkingLevel: paperKey === 'Paper 3' ? 'HIGH' : 'MEDIUM',
        });
        const test = safeParseJson(result.text);
        return new Response(
          JSON.stringify({ ok: true, test, modelUsed: result.modelUsed }),
          { status: 200, headers: JSON_HEADERS }
        );
      } catch (googleErr) {
        const backup = await callBackupProvider({
          env: env || {},
          systemInstruction,
          messages: [{ role: 'user', content: promptMsg }],
          jsonMode: true,
        });
        if (backup) {
          const test = safeParseJson(backup.text);
          return new Response(
            JSON.stringify({ ok: true, test, modelUsed: backup.modelUsed }),
            { status: 200, headers: JSON_HEADERS }
          );
        }
        throw googleErr;
      }
    }

    // ==================== ACTION 3: DEEP MENTOR CHAT (STREAMING + TOOLS) ====================
    const { messages = [], images = [] } = body;
    const systemInstruction = buildChatSystemPrompt(paperKey, mode);
    const plan = getModelPlan(env || {}, modelTier);

    const recent = messages.slice(-12);
    const lastUserText = [...recent].reverse().find((m) => m.role === 'user')?.content || '';
    const tools = buildToolsForChat({
      paperKey,
      mode,
      enableCodeExec,
      enableWebSearch,
      lastUserText,
    });

    const contents = recent.map((m, idx) => {
      const isLast = idx === recent.length - 1;
      const parts = [{ text: m.content || 'Please analyze the attached image in detail.' }];
      if (isLast && m.role === 'user' && images.length > 0) {
        for (const img of images.slice(0, 4)) {
          if (img?.base64 && img?.mimeType) {
            parts.push({
              inlineData: { mimeType: img.mimeType, data: img.base64 },
            });
          }
        }
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    if (stream && keys.length > 0) {
      try {
        const { upstreamBody, modelUsed, activeTools } = await openGeminiStream({
          keys,
          models: plan.models,
          contents,
          systemInstruction,
          temperature: 0.3,
          thinkingLevel: plan.thinkingLevel,
          tools,
        });

        const sseStream = createClientSseStream({ upstreamBody, modelUsed, activeTools });
        return new Response(sseStream, { status: 200, headers: SSE_HEADERS });
      } catch (streamErr) {
        // If Google failed completely and no images attached, try optional backup provider
        if (images.length === 0) {
          const backup = await callBackupProvider({
            env: env || {},
            systemInstruction,
            messages: recent,
            jsonMode: false,
          });
          if (backup) {
            const encoder = new TextEncoder();
            const fallbackStream = new ReadableStream({
              start(controller) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: 'meta', model: backup.modelUsed, tools: [] })}\n\n`)
                );
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: 'delta', text: backup.text })}\n\n`)
                );
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
                controller.close();
              },
            });
            return new Response(fallbackStream, { status: 200, headers: SSE_HEADERS });
          }
        }
        throw streamErr;
      }
    }

    // Non-streaming chat fallback
    const result = await callGeminiJsonOrText({
      keys,
      models: plan.models,
      contents,
      systemInstruction,
      jsonMode: false,
      temperature: 0.3,
      thinkingLevel: plan.thinkingLevel,
      tools,
    });
    return new Response(
      JSON.stringify({ ok: true, reply: result.text, modelUsed: result.modelUsed }),
      { status: 200, headers: JSON_HEADERS }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'SERVER_ERROR',
        message: err?.message || 'CA Sarthi engine se connect karne mein dikkat aayi. Kripya dubara try karein.',
      }),
      { status: 500, headers: JSON_HEADERS }
    );
  }
}
