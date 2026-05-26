const fs = require('fs');
const path = require('path');
const { tasks } = require('../data/tasks');

function loadDotEnv() {
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}
loadDotEnv();

const MAX_JSON_BYTES = 14 * 1024 * 1024;
const DEFAULT_SCENE_MODEL = process.env.LLM_SCENE_MODEL || process.env.OPENROUTER_SCENE_MODEL || 'google/gemini-2.5-flash';
const DEFAULT_AUDIO_MODEL = process.env.LLM_AUDIO_MODEL || process.env.OPENROUTER_AUDIO_MODEL || 'google/gemini-2.5-flash';
const DEFAULT_API_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const API_ENDPOINT_URL = normalizeChatCompletionsUrl(
  process.env.LLM_API_ENDPOINT_URL ||
  process.env.OPENROUTER_API_ENDPOINT_URL ||
  process.env.OPENAI_API_ENDPOINT_URL ||
  process.env.LLM_API_BASE_URL ||
  process.env.OPENROUTER_API_BASE_URL ||
  process.env.OPENAI_BASE_URL ||
  DEFAULT_API_ENDPOINT
);
const TTS_API_ENDPOINT_URL = normalizeAudioSpeechUrl(
  process.env.TTS_API_ENDPOINT_URL ||
  process.env.LINGYA_TTS_API_ENDPOINT_URL ||
  process.env.OPENAI_TTS_API_ENDPOINT_URL ||
  deriveAudioSpeechUrl(API_ENDPOINT_URL)
);
const STT_API_ENDPOINT_URL = normalizeAudioTranscriptionsUrl(
  process.env.STT_API_ENDPOINT_URL ||
  process.env.LINGYA_STT_API_ENDPOINT_URL ||
  process.env.OPENAI_STT_API_ENDPOINT_URL ||
  deriveAudioTranscriptionsUrl(API_ENDPOINT_URL)
);
const DEFAULT_TTS_MODEL = process.env.TTS_MODEL || process.env.LINGYA_TTS_MODEL || 'seed-tts-1.1';
const DEFAULT_TTS_VOICE = process.env.TTS_VOICE || process.env.LINGYA_TTS_VOICE || 'zh_female_vv_uranus_bigtts';
const DEFAULT_TTS_FORMAT = process.env.TTS_RESPONSE_FORMAT || process.env.LINGYA_TTS_RESPONSE_FORMAT || 'mp3';
const DEFAULT_STT_MODEL = process.env.STT_MODEL || process.env.LINGYA_STT_MODEL || 'whisper-1';

function normalizeChatCompletionsUrl(value) {
  const endpoint = String(value || DEFAULT_API_ENDPOINT).trim().replace(/\/+$/, '');
  if (!endpoint) return DEFAULT_API_ENDPOINT;
  if (/\/chat\/completions$/i.test(endpoint)) return endpoint;
  if (/\/v\d+$/i.test(endpoint)) return `${endpoint}/chat/completions`;
  return `${endpoint}/v1/chat/completions`;
}

function normalizeAudioSpeechUrl(value) {
  const endpoint = String(value || '').trim().replace(/\/+$/, '');
  if (!endpoint) return deriveAudioSpeechUrl(DEFAULT_API_ENDPOINT);
  if (/\/audio\/speech$/i.test(endpoint)) return endpoint;
  if (/\/v\d+$/i.test(endpoint)) return `${endpoint}/audio/speech`;
  return `${endpoint}/v1/audio/speech`;
}

function deriveAudioSpeechUrl(chatEndpoint) {
  const endpoint = String(chatEndpoint || DEFAULT_API_ENDPOINT).trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(endpoint)) return endpoint.replace(/\/chat\/completions$/i, '/audio/speech');
  if (/\/v\d+$/i.test(endpoint)) return `${endpoint}/audio/speech`;
  return `${endpoint}/v1/audio/speech`;
}

function normalizeAudioTranscriptionsUrl(value) {
  const endpoint = String(value || '').trim().replace(/\/+$/, '');
  if (!endpoint) return deriveAudioTranscriptionsUrl(DEFAULT_API_ENDPOINT);
  if (/\/audio\/transcriptions$/i.test(endpoint)) return endpoint;
  if (/\/v\d+$/i.test(endpoint)) return `${endpoint}/audio/transcriptions`;
  return `${endpoint}/v1/audio/transcriptions`;
}

function deriveAudioTranscriptionsUrl(chatEndpoint) {
  const endpoint = String(chatEndpoint || DEFAULT_API_ENDPOINT).trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(endpoint)) return endpoint.replace(/\/chat\/completions$/i, '/audio/transcriptions');
  if (/\/v\d+$/i.test(endpoint)) return `${endpoint}/audio/transcriptions`;
  return `${endpoint}/v1/audio/transcriptions`;
}

function isOpenRouterEndpoint(value) {
  try {
    return new URL(value).hostname.toLowerCase().includes('openrouter.ai');
  } catch (_) {
    return false;
  }
}

function send(res, status, body, headers = {}) {
  const isObject = typeof body === 'object' && !Buffer.isBuffer(body);
  const payload = isObject ? JSON.stringify(body) : body;
  res.writeHead(status, {
    'Content-Type': isObject ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers
  });
  res.end(payload);
}

function readJson(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body || '{}')); }
    catch { return Promise.reject(Object.assign(new Error('Invalid JSON body'), { status: 400 })); }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8') || '{}';
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function getKey() {
  return process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || '';
}

function getTtsKey() {
  return process.env.TTS_API_KEY || process.env.LINGYA_API_KEY || getKey();
}

function getSttKey() {
  return process.env.STT_API_KEY || process.env.LINGYA_API_KEY || getKey();
}

function normalizedUnit(unit) {
  if (unit === undefined || unit === null || unit === '' || unit === 'all') return 'all';
  const n = Number(unit);
  return Number.isInteger(n) && n >= 1 && n <= 15 ? n : 'all';
}

function tasksForScope(unit) {
  const scope = normalizedUnit(unit);
  return scope === 'all' ? tasks : tasks.filter(t => t.unit === scope);
}

function pickTask({ taskId, unit = 'all', mode = 'random', previousTaskId } = {}) {
  const pool = tasksForScope(unit);
  if (!pool.length) return tasks[Math.floor(Math.random() * tasks.length)];
  if (taskId) return pool.find(t => t.id === taskId) || tasks.find(t => t.id === taskId) || pool[0];
  if (mode === 'sequence') {
    const prevIndex = pool.findIndex(t => t.id === previousTaskId);
    return pool[(prevIndex + 1) % pool.length];
  }
  if (pool.length === 1) return pool[0];
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (previousTaskId) {
    let guard = 0;
    while (next.id === previousTaskId && guard < 6) {
      next = pool[Math.floor(Math.random() * pool.length)];
      guard += 1;
    }
  }
  return next;
}

function unitsSummary() {
  const map = new Map();
  for (const t of tasks) map.set(t.unit, (map.get(t.unit) || 0) + 1);
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([unit, count]) => ({ unit, count }));
}

function localScene(task, difficulty = 'normal') {
  const pressure = difficulty === 'hard'
    ? '对方只给你几秒钟回应，而且旁边有人在等。'
    : difficulty === 'easy'
      ? '气氛友好，但你仍要快速说清楚。'
      : '现场有一点小尴尬或时间压力。';
  const where = [
    '早高峰的咖啡店柜台前', '办公室茶水间门口', '地铁站售票机旁', '朋友家门口',
    '酒店前台', '会议开始前的走廊', '超市收银台', '电话另一端的客服排队中'
  ][Math.floor(Math.random() * 8)];
  return {
    setup: `${where}，你正在和一个真实的人处理一件小事：${task.sample} ${pressure}`,
    mission: `在10秒内完成任务：${task.title}。重点不是完美，而是让对方立刻明白你要什么。`,
    pocketPhrases: task.chunks.slice(0, 2),
    taskTitle: task.title,
    generatedBy: 'local-fallback'
  };
}

function localEvaluation({ task, transcriptHint }) {
  const text = (transcriptHint || '').trim();
  const hasText = text.length > 0;
  const hasChunk = task.chunks.some(c => text.toLowerCase().includes(c.replace(/\.\.\./g, '').toLowerCase().split(' ')[0]));
  return {
    transcript: hasText ? text : '(本地模式无法听音频；请配置 LLM_API_KEY / OPENROUTER_API_KEY 后获取真实音频转写。)',
    goalCheck: hasText ? (hasChunk || text.split(/\s+/).length >= 4 ? 'Pass' : 'Needs work') : 'Needs LLM API',
    goalReason: hasText ? `你给出了可理解的信息；下一步要更贴近任务“${task.title}”。` : '没有可分析的转录文本。',
    fluencyCheck: hasText ? '本地模式只能看文本长度和常见语块，无法判断真实停顿、重音和发音。' : '请使用支持音频输入的多模态模型进行真实录音评估。',
    oneUpgrade: {
      original: hasText ? '过长或犹豫的开头' : '无',
      replacement: task.chunks[0],
      drill: `下一轮先把 “${task.chunks[0]}” 脱口而出，再补内容。`
    },
    habitWhisper: task.languagePoints[0] || '用短句，不要在10秒里组装复杂语法。',
    score: hasText ? 60 : 0,
    model: 'local-fallback'
  };
}

function makeJsonError(message, raw, cause) {
  const error = new Error(message);
  error.code = 'INVALID_MODEL_JSON';
  error.raw = String(raw || '').slice(0, 1200);
  if (cause) error.cause = cause;
  return error;
}

function parseJsonCandidate(candidate) {
  const text = String(candidate || '').replace(/^\uFEFF/, '').trim();
  if (!text) throw makeJsonError('Empty model response', candidate);
  const variants = [
    text,
    text.replace(/,\s*([}\]])/g, '$1')
  ];
  let lastError;
  for (const item of variants) {
    try { return JSON.parse(item); } catch (error) { lastError = error; }
  }
  throw makeJsonError('Model response is not valid JSON', text, lastError);
}

function balancedJsonSlice(text) {
  const raw = String(text || '');
  const start = raw.search(/[{[]/);
  if (start < 0) return '';
  const open = raw[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return raw.slice(start, i + 1);
    }
  }
  return '';
}

function extractJson(text) {
  if (text && typeof text === 'object') return text;
  if (!text) throw makeJsonError('Empty model response', text);
  const raw = String(text).trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [
    fenced ? fenced[1] : '',
    raw,
    balancedJsonSlice(fenced ? fenced[1] : raw),
    raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)
  ].filter(Boolean);

  let lastError;
  for (const candidate of candidates) {
    try { return parseJsonCandidate(candidate); } catch (error) { lastError = error; }
  }
  throw makeJsonError('Model response is not JSON', raw, lastError);
}

function isJsonParseError(error) {
  return error?.code === 'INVALID_MODEL_JSON' || error instanceof SyntaxError;
}

async function openrouterChat({ key, model, messages, responseFormat }) {
  const headers = {
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json'
  };
  if (isOpenRouterEndpoint(API_ENDPOINT_URL)) {
    headers['HTTP-Referer'] = process.env.APP_PUBLIC_URL || 'http://localhost:3000';
    headers['X-Title'] = 'Vibe Tutor Speaking H5';
  }

  const response = await fetch(API_ENDPOINT_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.35,
      ...(responseFormat ? { response_format: responseFormat } : {})
    })
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = json?.error?.message || json?.message || response.statusText;
    const error = new Error(`LLM API ${response.status}: ${msg}`);
    error.status = response.status;
    error.payload = json;
    throw error;
  }
  return json;
}

async function createSpeechWithAI({ key, text }) {
  const body = {
    model: DEFAULT_TTS_MODEL,
    input: text,
    voice: DEFAULT_TTS_VOICE,
    response_format: DEFAULT_TTS_FORMAT
  };
  const instructions = process.env.TTS_INSTRUCTIONS || process.env.LINGYA_TTS_INSTRUCTIONS ||
    'Speak clearly and naturally for a Chinese learner. Keep a calm coaching tone.';
  if (instructions && /^gpt-4o/i.test(DEFAULT_TTS_MODEL)) body.instructions = instructions;
  const speed = Number(process.env.TTS_SPEED || process.env.LINGYA_TTS_SPEED || '');
  if (Number.isFinite(speed) && speed > 0) body.speed = speed;

  const response = await fetch(TTS_API_ENDPOINT_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!response.ok) {
    let msg = buffer.toString('utf8').slice(0, 600) || response.statusText;
    try {
      const parsed = JSON.parse(msg);
      msg = parsed?.error?.message || parsed?.message || msg;
    } catch (_) {}
    const error = new Error(`TTS API ${response.status}: ${msg}`);
    error.status = response.status;
    throw error;
  }
  return {
    buffer,
    contentType: response.headers.get('content-type') || `audio/${DEFAULT_TTS_FORMAT}`
  };
}

function audioFileNameFromMime(audioMime) {
  if (audioMime?.includes('mp3') || audioMime?.includes('mpeg')) return 'recording.mp3';
  if (audioMime?.includes('webm')) return 'recording.webm';
  if (audioMime?.includes('ogg')) return 'recording.ogg';
  if (audioMime?.includes('m4a') || audioMime?.includes('mp4')) return 'recording.m4a';
  return 'recording.wav';
}

async function transcribeAudioWithAI({ key, audioBase64, audioMime }) {
  const buffer = Buffer.from(String(audioBase64 || ''), 'base64');
  if (!buffer.length) throw Object.assign(new Error('Empty audio buffer'), { status: 400 });

  const form = new FormData();
  form.append('model', DEFAULT_STT_MODEL);
  form.append('file', new Blob([buffer], { type: audioMime || 'audio/wav' }), audioFileNameFromMime(audioMime));
  if (process.env.STT_LANGUAGE || process.env.LINGYA_STT_LANGUAGE) {
    form.append('language', process.env.STT_LANGUAGE || process.env.LINGYA_STT_LANGUAGE);
  }

  const response = await fetch(STT_API_ENDPOINT_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`
    },
    body: form
  });
  const text = await response.text();
  let json = {};
  try { json = JSON.parse(text); } catch (_) {}
  if (!response.ok) {
    const msg = json?.error?.message || json?.message || text.slice(0, 600) || response.statusText;
    const error = new Error(`STT API ${response.status}: ${msg}`);
    error.status = response.status;
    error.payload = json;
    throw error;
  }
  const transcript = String(json.text || json.transcript || '').trim();
  if (!transcript) {
    const error = new Error('STT API returned empty transcript');
    error.status = 502;
    error.payload = json;
    throw error;
  }
  return transcript;
}

async function generateSceneWithAI({ key, task, difficulty }) {
  const prompt = `# Role\n你是一位在好莱坞指导演员即兴表演、并做跨文化商务沟通训练的资深英语口语教练。\n\n# Task\n为“10秒极限口语生存训练”生成一个极其日常、具体、有轻微压力的微场景。\n\n# Input Data\n- 任务标题：${task.title}\n- 来源线索：${task.source}\n- 任务说明：${task.sample}\n- 常见语块：${task.chunks.join(' / ')}\n- 语言点：${task.languagePoints.join(' / ')}\n- 难度：${difficulty}\n\n# Rules\n1. 不要给参考答案，不要给完整范文。\n2. 场景必须像真实生活里的10秒反应，不要考试作文。\n3. pocketPhrases 只能给2个最可靠的安全岛语块。\n4. 只输出 JSON。\n\n# JSON schema\n{\n  "setup": "一到两句话，包含地点、对象、小麻烦或时间压力",\n  "mission": "一句话说明10秒内要达成的沟通意图",\n  "pocketPhrases": ["chunk 1", "chunk 2"],\n  "taskTitle": "${task.title}"\n}`;

  const json = await openrouterChat({
    key,
    model: DEFAULT_SCENE_MODEL,
    messages: [
      { role: 'system', content: 'You create compact JSON only. No markdown.' },
      { role: 'user', content: prompt }
    ],
    responseFormat: { type: 'json_object' }
  });
  const content = json.choices?.[0]?.message?.content || '';
  const parsed = extractJson(content);
  return {
    setup: String(parsed.setup || ''),
    mission: String(parsed.mission || ''),
    pocketPhrases: Array.isArray(parsed.pocketPhrases) ? parsed.pocketPhrases.slice(0, 2).map(String) : task.chunks.slice(0, 2),
    taskTitle: String(parsed.taskTitle || task.title),
    generatedBy: DEFAULT_SCENE_MODEL
  };
}

function buildAudioContent({ text, audioBase64, format, style }) {
  const audioPayload = { data: audioBase64, format };
  if (style === 'snake') {
    return [
      { type: 'text', text },
      { type: 'input_audio', input_audio: audioPayload }
    ];
  }
  return [
    { type: 'text', text },
    { type: 'input_audio', inputAudio: audioPayload }
  ];
}

async function evaluateWithAI({ key, task, scene, audioBase64, audioMime, transcriptHint }) {
  const format = audioMime?.includes('mp3') ? 'mp3'
    : audioMime?.includes('mpeg') ? 'mp3'
      : audioMime?.includes('wav') ? 'wav'
        : audioMime?.includes('webm') ? 'webm'
          : 'wav';

  const textPrompt = `# Role\n你是一个严厉但保护学习者信心的英语口语教练。你不提供完美范文、不做diff，只检查任务是否完成、流畅度和一个最小升级点。\n\n# Context\n任务：${task.title}\n任务来源线索：${task.source}\n原始任务说明：${task.sample}\n场景：${scene.setup}\n10秒意图：${scene.mission}\n安全岛语块：${(scene.pocketPhrases || task.chunks).join(' / ')}\n可选手动转录提示：${transcriptHint || '(none)'}\n\n# What to do\n请先尽量转写我的音频，保留 um/uh/重复/自我修正。然后基于场景意图给反馈。\n\n# Absolute constraints\n1. 绝对不要给完整参考答案或完整重写。\n2. The ONE Upgrade 只能给一个高频 chunk。\n3. 反馈短、具体、可马上练。\n4. 只输出一个合法 JSON object。不要 markdown，不要解释，不要代码块，不要尾随逗号。\n5. 所有 key 必须使用双引号；score 必须是 0 到 100 的整数。\n\n# Required JSON shape\n{\n  "transcript": "audio transcript with fillers if possible",\n  "goalCheck": "Pass|Fail|Needs work",\n  "goalReason": "one short sentence in Chinese",\n  "fluencyCheck": "one concrete diagnosis in Chinese",\n  "oneUpgrade": {"original": "one awkward phrase or habit", "replacement": "one natural chunk", "drill": "one tiny drill in Chinese"},\n  "habitWhisper": "one micro habit about wording/pronunciation/rhythm in Chinese",\n  "score": 0\n}`;

  async function attempt(style, retry = false) {
    const json = await openrouterChat({
      key,
      model: DEFAULT_AUDIO_MODEL,
      messages: [
        { role: 'system', content: retry
          ? 'Return ONLY a minified valid JSON object. Double quotes only. No markdown. No prose.'
          : 'Return valid compact JSON only. You can understand audio and evaluate spoken English.' },
        { role: 'user', content: buildAudioContent({ text: textPrompt, audioBase64, format, style }) }
      ],
      responseFormat: { type: 'json_object' }
    });
    const content = json.choices?.[0]?.message?.content || '';
    return extractJson(content);
  }

  async function attemptWithJsonRetry(style) {
    try {
      return await attempt(style, false);
    } catch (error) {
      if (!isJsonParseError(error)) throw error;
      return await attempt(style, true);
    }
  }

  let parsed;
  try {
    parsed = await attemptWithJsonRetry(process.env.OPENROUTER_AUDIO_FIELD_STYLE || 'camel');
  } catch (error) {
    if (error.status === 400 && !process.env.OPENROUTER_AUDIO_FIELD_STYLE) parsed = await attemptWithJsonRetry('snake');
    else throw error;
  }

  return {
    transcript: String(parsed.transcript || ''),
    goalCheck: String(parsed.goalCheck || 'Needs work'),
    goalReason: String(parsed.goalReason || ''),
    fluencyCheck: String(parsed.fluencyCheck || ''),
    oneUpgrade: {
      original: String(parsed.oneUpgrade?.original || ''),
      replacement: String(parsed.oneUpgrade?.replacement || task.chunks[0]),
      drill: String(parsed.oneUpgrade?.drill || '')
    },
    habitWhisper: String(parsed.habitWhisper || ''),
    score: Math.max(0, Math.min(100, Number(parsed.score || 0))),
    model: DEFAULT_AUDIO_MODEL
  };
}

async function evaluateTranscriptWithAI({ key, task, scene, transcript, transcriptHint }) {
  const textPrompt = `# Role\n你是一个严厉但保护学习者信心的英语口语教练。你不提供完美范文、不做diff，只检查任务是否完成、流畅度和一个最小升级点。\n\n# Context\n任务：${task.title}\n任务来源线索：${task.source}\n原始任务说明：${task.sample}\n场景：${scene.setup}\n10秒意图：${scene.mission}\n安全岛语块：${(scene.pocketPhrases || task.chunks).join(' / ')}\n真实音频转写：${transcript || '(empty)'}\n可选手动补充提示：${transcriptHint || '(none)'}\n\n# What to do\n只基于“真实音频转写”评估。不要编造用户没说过的话。如果转写很短或不清楚，就如实指出。\n\n# Absolute constraints\n1. 绝对不要给完整参考答案或完整重写。\n2. The ONE Upgrade 只能给一个高频 chunk。\n3. 反馈短、具体、可马上练。\n4. transcript 字段必须原样保留上面的真实音频转写，不要改写成示范答案。\n5. 只输出一个合法 JSON object。不要 markdown，不要解释，不要代码块，不要尾随逗号。\n\n# Required JSON shape\n{\n  "transcript": "${String(transcript || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}",\n  "goalCheck": "Pass|Fail|Needs work",\n  "goalReason": "one short sentence in Chinese",\n  "fluencyCheck": "one concrete diagnosis in Chinese",\n  "oneUpgrade": {"original": "one awkward phrase or habit from transcript", "replacement": "one natural chunk", "drill": "one tiny drill in Chinese"},\n  "habitWhisper": "one micro habit about wording/pronunciation/rhythm in Chinese",\n  "score": 0\n}`;

  async function attempt(retry = false) {
    const json = await openrouterChat({
      key,
      model: DEFAULT_AUDIO_MODEL,
      messages: [
        { role: 'system', content: retry
          ? 'Return ONLY a minified valid JSON object. Keep transcript exactly as provided. No markdown.'
          : 'Return valid compact JSON only. Keep transcript exactly as provided.' },
        { role: 'user', content: textPrompt }
      ],
      responseFormat: { type: 'json_object' }
    });
    return extractJson(json.choices?.[0]?.message?.content || '');
  }

  let parsed;
  try {
    parsed = await attempt(false);
  } catch (error) {
    if (!isJsonParseError(error)) throw error;
    parsed = await attempt(true);
  }

  return {
    transcript: transcript || String(parsed.transcript || ''),
    goalCheck: String(parsed.goalCheck || 'Needs work'),
    goalReason: String(parsed.goalReason || ''),
    fluencyCheck: String(parsed.fluencyCheck || ''),
    oneUpgrade: {
      original: String(parsed.oneUpgrade?.original || ''),
      replacement: String(parsed.oneUpgrade?.replacement || task.chunks[0]),
      drill: String(parsed.oneUpgrade?.drill || '')
    },
    habitWhisper: String(parsed.habitWhisper || ''),
    score: Math.max(0, Math.min(100, Number(parsed.score || 0))),
    model: `${DEFAULT_STT_MODEL} + ${DEFAULT_AUDIO_MODEL}`,
    transcriptionBy: DEFAULT_STT_MODEL
  };
}

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/config') {
    return send(res, 200, {
      hasServerKey: Boolean(getKey()),
      hasTtsKey: Boolean(getTtsKey()),
      hasSttKey: Boolean(getSttKey()),
      taskCount: tasks.length,
      units: unitsSummary(),
      apiEndpointHost: (() => {
        try { return new URL(API_ENDPOINT_URL).host; } catch (_) { return ''; }
      })(),
      ttsEndpointHost: (() => {
        try { return new URL(TTS_API_ENDPOINT_URL).host; } catch (_) { return ''; }
      })(),
      sttEndpointHost: (() => {
        try { return new URL(STT_API_ENDPOINT_URL).host; } catch (_) { return ''; }
      })()
    });
  }

  if (req.method === 'GET' && pathname === '/api/tasks') {
    return send(res, 200, { tasks, units: unitsSummary() });
  }

  if (req.method === 'POST' && pathname === '/api/scene') {
    const body = await readJson(req);
    const task = pickTask({
      taskId: body.taskId,
      unit: body.unit,
      mode: body.mode,
      previousTaskId: body.previousTaskId
    });
    const difficulty = ['easy', 'normal', 'hard'].includes(body.difficulty) ? body.difficulty : 'normal';
    const key = getKey();
    if (!key) {
      return send(res, 200, { task, scene: localScene(task, difficulty), warning: '未配置 LLM_API_KEY / OPENROUTER_API_KEY，已使用本地场景生成。' });
    }
    try {
      const scene = await generateSceneWithAI({ key, task, difficulty });
      return send(res, 200, { task, scene });
    } catch (error) {
      return send(res, 200, { task, scene: localScene(task, difficulty), warning: `AI 场景生成失败，已回退本地：${error.message}` });
    }
  }

  if (req.method === 'POST' && pathname === '/api/tts') {
    const body = await readJson(req);
    const text = String(body.text || '').trim().slice(0, 1200);
    const key = getTtsKey();
    if (!text) return send(res, 400, { error: '缺少要朗读的文本。' });
    if (!key) return send(res, 503, { error: '未配置 TTS_API_KEY / LLM_API_KEY，无法生成题目朗读。' });

    try {
      const audio = await createSpeechWithAI({ key, text });
      res.writeHead(200, {
        'Content-Type': audio.contentType,
        'Cache-Control': 'no-store',
        'Content-Length': audio.buffer.length
      });
      return res.end(audio.buffer);
    } catch (error) {
      return send(res, error.status && error.status < 500 ? error.status : 502, {
        error: error.message,
        hint: '请确认 TTS_MODEL / TTS_VOICE 是灵芽 API 支持的 OpenAI-compatible TTS 配置。'
      });
    }
  }

  if (req.method === 'POST' && pathname === '/api/evaluate') {
    const body = await readJson(req);
    const task = tasks.find(t => t.id === body.taskId) || pickTask();
    const scene = body.scene || localScene(task);
    const key = getKey();
    const audioBase64 = String(body.audioBase64 || '').replace(/^data:[^,]+,/, '');
    const audioMime = String(body.audioMime || 'audio/wav');
    const transcriptHint = String(body.transcriptHint || '');

    if (!key) {
      return send(res, 200, { evaluation: localEvaluation({ task, scene, transcriptHint }), warning: '未配置 LLM_API_KEY / OPENROUTER_API_KEY，无法进行真实音频评估。' });
    }
    if (!audioBase64 || audioBase64.length < 1000) return send(res, 400, { error: '缺少有效录音数据。请重新录音。' });

    try {
      const sttKey = getSttKey();
      if (!/^(1|true|yes)$/i.test(process.env.DISABLE_STT || '') && sttKey) {
        const transcript = await transcribeAudioWithAI({ key: sttKey, audioBase64, audioMime });
        const evaluation = await evaluateTranscriptWithAI({ key, task, scene, transcript, transcriptHint });
        return send(res, 200, { evaluation });
      }
      const evaluation = await evaluateWithAI({ key, task, scene, audioBase64, audioMime, transcriptHint });
      return send(res, 200, { evaluation, warning: '未启用 STT，已回退为多模态音频直评；如果模型不支持音频，转写可能不准。' });
    } catch (error) {
      if (!isJsonParseError(error) && /STT API|transcript/i.test(error.message || '') && !/^(1|true|yes)$/i.test(process.env.DISABLE_AUDIO_FALLBACK || '')) {
        try {
          const evaluation = await evaluateWithAI({ key, task, scene, audioBase64, audioMime, transcriptHint });
          return send(res, 200, { evaluation, warning: `STT 转写失败，已回退为音频直评：${error.message}` });
        } catch (_) {}
      }
      return send(res, error.status && error.status < 500 ? error.status : 502, {
        error: error.message,
        hint: '请确认 STT_MODEL=whisper-1 可用；否则音频直评模型必须真正支持 audio input。'
      });
    }
  }

  return send(res, 404, { error: 'API route not found' });
}

module.exports = {
  handleApi,
  send,
  tasks,
  unitsSummary,
  DEFAULT_SCENE_MODEL,
  DEFAULT_AUDIO_MODEL,
  API_ENDPOINT_URL,
  TTS_API_ENDPOINT_URL,
  STT_API_ENDPOINT_URL,
  DEFAULT_TTS_MODEL,
  DEFAULT_TTS_VOICE,
  DEFAULT_STT_MODEL
};
