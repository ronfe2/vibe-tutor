const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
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
const DEFAULT_VOLCENGINE_TTS_ENDPOINT = 'https://openspeech.bytedance.com/api/v3/tts/unidirectional/sse';
const TTS_PROVIDER = normalizeTtsProvider(process.env.TTS_PROVIDER || inferTtsProvider());
const TTS_API_ENDPOINT_URL = TTS_PROVIDER === 'volcengine'
  ? String(process.env.TTS_API_ENDPOINT_URL || process.env.VOLCENGINE_TTS_API_ENDPOINT_URL || DEFAULT_VOLCENGINE_TTS_ENDPOINT).trim()
  : normalizeAudioSpeechUrl(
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
const DEFAULT_TTS_MODEL = process.env.TTS_MODEL || process.env.LINGYA_TTS_MODEL || (TTS_PROVIDER === 'volcengine' ? 'seed-tts-2.0' : 'seed-tts-1.1');
const DEFAULT_TTS_VOICE = process.env.TTS_VOICE || process.env.LINGYA_TTS_VOICE || 'zh_female_vv_uranus_bigtts';
const DEFAULT_TTS_FORMAT = process.env.TTS_RESPONSE_FORMAT || process.env.LINGYA_TTS_RESPONSE_FORMAT || 'mp3';
const DEFAULT_STT_MODEL = process.env.STT_MODEL || process.env.LINGYA_STT_MODEL || 'whisper-1';
const ACCESS_CODE = String(process.env.APP_ACCESS_CODE || process.env.ACCESS_CODE || '').trim();
const AUTH_COOKIE_NAME = 'vt_access';
const RAW_AUTH_TTL_SECONDS = Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 7 * 24 * 60 * 60);
const AUTH_TTL_SECONDS = Number.isFinite(RAW_AUTH_TTL_SECONDS) ? Math.max(300, RAW_AUTH_TTL_SECONDS) : 7 * 24 * 60 * 60;

function normalizeTtsProvider(value) {
  const provider = String(value || '').trim().toLowerCase();
  if (['volc', 'volcano', 'volcengine', 'huoshan', 'doubao'].includes(provider)) return 'volcengine';
  if (['openai', 'lingya', 'openai-compatible', 'compatible'].includes(provider)) return 'openai';
  return provider || 'openai';
}

function inferTtsProvider() {
  return (
    process.env.VOLCENGINE_TTS_APP_ID ||
    process.env.VOLCENGINE_TTS_ACCESS_TOKEN ||
    process.env.VOLCENGINE_TTS_TOKEN ||
    process.env.VOLC_TTS_APP_ID ||
    process.env.VOLC_TTS_TOKEN
  ) ? 'volcengine' : 'openai';
}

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
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    ...headers
  });
  res.end(payload);
}

function accessControlEnabled() {
  return Boolean(ACCESS_CODE);
}

function authSecret() {
  return String(process.env.APP_AUTH_SECRET || process.env.AUTH_SECRET || getKey() || ACCESS_CODE || 'vibe-tutor-local');
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function timingSafeStringEqual(a, b) {
  const left = sha256Buffer(a);
  const right = sha256Buffer(b);
  return crypto.timingSafeEqual(left, right);
}

function signAuthPayload(payloadBase64) {
  return crypto.createHmac('sha256', authSecret()).update(payloadBase64).digest('base64url');
}

function createAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    v: 1,
    sub: 'shared-access',
    iat: now,
    exp: now + AUTH_TTL_SECONDS
  })).toString('base64url');
  return `v1.${payload}.${signAuthPayload(payload)}`;
}

function verifyAccessToken(token) {
  if (!accessControlEnabled()) return true;
  const raw = String(token || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const [, payloadBase64, signature] = parts;
  const expected = signAuthPayload(payloadBase64);
  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) return false;
  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    return Number(payload.exp || 0) > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
}

const SHARE_TOKEN_TTL = 24 * 60 * 60; // 24 hours for QR share links

function createShareToken() {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    v: 2,
    sub: 'share-card',
    iat: now,
    exp: now + SHARE_TOKEN_TTL
  })).toString('base64url');
  return `v2.${payload}.${signAuthPayload(payload)}`;
}

function verifyShareToken(token) {
  const raw = String(token || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'v2') return false;
  const [, payloadBase64, signature] = parts;
  const expected = signAuthPayload(payloadBase64);
  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) return false;
  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    if (payload.sub !== 'share-card') return false;
    return Number(payload.exp || 0) > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
}

function cookieValue(req, name) {
  const raw = String(req.headers?.cookie || '');
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try { return decodeURIComponent(part.slice(idx + 1).trim()); }
      catch (_) { return ''; }
    }
  }
  return '';
}

function authTokenFromRequest(req) {
  const bearer = String(req.headers?.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1] || '';
  return bearer || String(req.headers?.['x-access-token'] || '') || cookieValue(req, AUTH_COOKIE_NAME);
}

function isAuthenticatedRequest(req) {
  return !accessControlEnabled() || verifyAccessToken(authTokenFromRequest(req));
}

function cookieAttrs(req, maxAge) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = proto === 'https' || process.env.VERCEL === '1';
  return [
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    secure ? 'Secure' : ''
  ].filter(Boolean).join('; ');
}

function authCookieHeader(req, token) {
  return `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieAttrs(req, AUTH_TTL_SECONDS)}`;
}

function clearAuthCookieHeader(req) {
  return `${AUTH_COOKIE_NAME}=; ${cookieAttrs(req, 0)}`;
}

function requireApiAuth(req, res) {
  if (isAuthenticatedRequest(req)) return true;
  send(res, 401, {
    error: '请先输入访问口令后再使用 AI 功能。',
    accessRequired: true,
    authenticated: false
  });
  return false;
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
  if (TTS_PROVIDER === 'volcengine') {
    return normalizeVolcengineToken(process.env.VOLCENGINE_TTS_API_KEY ||
      process.env.VOLCENGINE_TTS_ACCESS_TOKEN ||
      process.env.VOLCENGINE_TTS_TOKEN ||
      process.env.VOLC_TTS_TOKEN ||
      process.env.TTS_API_KEY ||
      '');
  }
  return process.env.TTS_API_KEY || process.env.LINGYA_API_KEY || getKey();
}

function normalizeVolcengineToken(value) {
  return String(value || '')
    .trim()
    .replace(/^Bearer\s*;\s*/i, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
}

function getSttKey() {
  return process.env.STT_API_KEY || process.env.LINGYA_API_KEY || getKey();
}

function getVolcengineTtsAppId() {
  return process.env.VOLCENGINE_TTS_APP_ID || process.env.VOLC_TTS_APP_ID || process.env.TTS_APP_ID || '';
}

function getVolcengineTtsCluster() {
  return process.env.VOLCENGINE_TTS_CLUSTER || process.env.VOLC_TTS_CLUSTER || process.env.TTS_CLUSTER || 'volcano_tts';
}

function getVolcengineTtsAuthMode() {
  return String(process.env.VOLCENGINE_TTS_AUTH_MODE || process.env.VOLC_TTS_AUTH_MODE || 'api-key').trim().toLowerCase();
}

function getVolcengineTtsResourceId() {
  return process.env.VOLCENGINE_TTS_RESOURCE_ID || process.env.VOLC_TTS_RESOURCE_ID || process.env.TTS_RESOURCE_ID || DEFAULT_TTS_MODEL;
}

function getVolcengineTtsUid() {
  return process.env.VOLCENGINE_TTS_UID || process.env.VOLC_TTS_UID || process.env.TTS_UID || 'vibe-tutor';
}

function hasTtsConfig() {
  if (TTS_PROVIDER === 'volcengine') {
    const authMode = getVolcengineTtsAuthMode();
    if (authMode === 'app-token' || authMode === 'access-key') return Boolean(getVolcengineTtsAppId() && getTtsKey());
    return Boolean(getTtsKey());
  }
  return Boolean(getTtsKey());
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
    npcLine: 'Sorry, what would you like me to do?',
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

function randomReqId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function addFiniteNumber(target, key, value, { min, max } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return;
  if (min !== undefined && n < min) return;
  if (max !== undefined && n > max) return;
  target[key] = n;
}

function addVolcengineRate(target, key, ratioValue) {
  if (ratioValue === undefined || ratioValue === null || ratioValue === '') return;
  const n = Number(ratioValue);
  if (!Number.isFinite(n) || n <= 0) return;
  // 新版火山 TTS 使用 -50 ~ 100 的 rate；页面配置继续保留 1.0 这种 ratio 写法。
  target[key] = Math.max(-50, Math.min(100, Math.round((n - 1) * 100)));
}

function volcengineTtsHeaders({ appid, key }) {
  const resourceId = getVolcengineTtsResourceId();
  const authMode = getVolcengineTtsAuthMode();
  const headers = {
    'Content-Type': 'application/json',
    'X-Api-Resource-Id': resourceId,
    'X-Api-Request-Id': randomReqId()
  };
  if (authMode === 'app-token') {
    // 旧版火山语音合成 v1 风格，只有显式指定 app-token 时才使用。
    headers.Authorization = `Bearer;${key}`;
  } else if (authMode === 'access-key') {
    headers['X-Api-App-Id'] = appid;
    headers['X-Api-Access-Key'] = key;
  } else {
    // 语音合成大模型 API Key 风格。
    headers['X-Api-Key'] = key;
  }
  return headers;
}

function parseMaybeJson(value) {
  try { return JSON.parse(value); } catch (_) { return null; }
}

function parseVolcengineSseItems(raw) {
  const items = [];
  let event = '';
  let data = [];
  const flush = () => {
    if (!data.length) return;
    const text = data.join('\n').trim();
    const parsed = parseMaybeJson(text);
    items.push(parsed || { event, raw: text });
    event = '';
    data = [];
  };
  for (const line of String(raw || '').split(/\r?\n/)) {
    if (!line.trim()) {
      flush();
    } else if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      data.push(line.slice(5).trimStart());
    }
  }
  flush();
  if (items.length) return items;

  const trimmed = String(raw || '').trim();
  const parsed = parseMaybeJson(trimmed);
  return parsed ? [parsed] : [];
}

async function createSpeechWithVolcengine({ text }) {
  const appid = getVolcengineTtsAppId();
  const token = getTtsKey();
  const authMode = getVolcengineTtsAuthMode();
  if (!token || ((authMode === 'app-token' || authMode === 'access-key') && !appid)) {
    const error = new Error(authMode === 'api-key'
      ? '未配置火山 TTS：需要 VOLCENGINE_TTS_API_KEY（也可继续填在 VOLCENGINE_TTS_ACCESS_TOKEN）。'
      : '未配置火山 TTS：当前认证模式需要 VOLCENGINE_TTS_APP_ID 和 VOLCENGINE_TTS_ACCESS_TOKEN。');
    error.status = 503;
    throw error;
  }

  const encoding = DEFAULT_TTS_FORMAT === 'mpeg' ? 'mp3' : DEFAULT_TTS_FORMAT;
  const audioParams = {
    format: encoding
  };
  addFiniteNumber(audioParams, 'sample_rate', process.env.TTS_SAMPLE_RATE || process.env.VOLCENGINE_TTS_SAMPLE_RATE, { min: 8000, max: 48000 });
  const reqParams = {
    text,
    speaker: DEFAULT_TTS_VOICE,
    audio_params: audioParams
  };
  addVolcengineRate(reqParams, 'speech_rate', process.env.TTS_SPEED || process.env.VOLCENGINE_TTS_SPEED);
  addVolcengineRate(reqParams, 'loudness_rate', process.env.TTS_VOLUME || process.env.VOLCENGINE_TTS_VOLUME);
  addVolcengineRate(reqParams, 'pitch_rate', process.env.TTS_PITCH || process.env.VOLCENGINE_TTS_PITCH);
  if (process.env.VOLCENGINE_TTS_EMOTION) reqParams.emotion = process.env.VOLCENGINE_TTS_EMOTION;

  const response = await fetch(TTS_API_ENDPOINT_URL, {
    method: 'POST',
    headers: volcengineTtsHeaders({ appid, key: token }),
    body: JSON.stringify({
      user: { uid: getVolcengineTtsUid() },
      req_params: reqParams
    })
  });

  const raw = await response.text();
  const items = parseVolcengineSseItems(raw);
  const statusCode = response.headers.get('x-api-status-code') || response.headers.get('x-tt-logid') || '';
  const statusMessage = response.headers.get('x-api-message') || response.headers.get('x-api-status-message') || '';
  if (!response.ok) {
    const first = items.find(Boolean) || {};
    const msg = first?.message || first?.error?.message || statusMessage || raw.slice(0, 600) || response.statusText;
    const error = new Error(`火山 TTS HTTP ${response.status}: ${msg}`);
    error.status = response.status;
    error.payload = items;
    throw error;
  }

  const audioChunks = [];
  let apiError = '';
  for (const item of items) {
    const code = item?.code ?? item?.status_code;
    if (code && ![0, 20000000, 3000].includes(Number(code))) {
      apiError = item?.message || item?.status_text || JSON.stringify(item).slice(0, 600);
    }
    const base64 = item?.data || item?.audio || item?.payload?.data;
    if (base64) audioChunks.push(Buffer.from(String(base64), 'base64'));
  }
  if (!audioChunks.length) {
    const msg = apiError || statusMessage || raw.slice(0, 600) || '火山 TTS 未返回音频 data';
    const error = new Error(`火山 TTS ${statusCode || 'ERROR'}: ${msg}`);
    error.status = apiError ? 400 : 502;
    error.payload = items;
    throw error;
  }
  const buffer = Buffer.concat(audioChunks);
  if (!buffer.length) {
    const error = new Error('火山 TTS 返回了空音频。');
    error.status = 502;
    throw error;
  }
  return {
    buffer,
    contentType: encoding === 'mp3' ? 'audio/mpeg' : `audio/${encoding}`
  };
}

async function createSpeech({ text }) {
  if (TTS_PROVIDER === 'volcengine') return createSpeechWithVolcengine({ text });
  return createSpeechWithAI({ key: getTtsKey(), text });
}

function audioFileNameFromMime(audioMime) {
  if (audioMime?.includes('mp3') || audioMime?.includes('mpeg')) return 'recording.mp3';
  if (audioMime?.includes('webm')) return 'recording.webm';
  if (audioMime?.includes('ogg')) return 'recording.ogg';
  if (audioMime?.includes('m4a') || audioMime?.includes('mp4')) return 'recording.m4a';
  return 'recording.wav';
}

function isTranscriptGarbled(text) {
  const t = String(text || '').trim();
  if (!t) return true;
  // Detect CJK or other non-Latin scripts that indicate STT hallucination on silent audio
  const nonLatin = t.match(/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff]/g);
  if (nonLatin && nonLatin.length > t.replace(/\s/g, '').length * 0.5) return true;
  // No recognizable English words and very short
  const words = t.split(/\s+/).filter(w => /^[a-zA-Z']+$/.test(w));
  if (words.length === 0 && t.length < 20) return true;
  return false;
}

async function transcribeAudioWithAI({ key, audioBase64, audioMime }) {
  const buffer = Buffer.from(String(audioBase64 || ''), 'base64');
  if (!buffer.length) throw Object.assign(new Error('Empty audio buffer'), { status: 400 });

  const form = new FormData();
  form.append('model', DEFAULT_STT_MODEL);
  form.append('file', new Blob([buffer], { type: audioMime || 'audio/wav' }), audioFileNameFromMime(audioMime));
  form.append('language', process.env.STT_LANGUAGE || process.env.LINGYA_STT_LANGUAGE || 'en');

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
  const prompt = `# Role\n你是一位在好莱坞指导演员即兴表演、并做跨文化商务沟通训练的资深英语口语教练。\n\n# Task\n为“10秒极限口语生存训练”生成一个极其日常、具体、有轻微压力的微场景。\n\n# Input Data\n- 任务标题：${task.title}\n- 来源线索：${task.source}\n- 任务说明：${task.sample}\n- 常见语块：${task.chunks.join(' / ')}\n- 语言点：${task.languagePoints.join(' / ')}\n- 难度：${difficulty}\n\n# Rules\n1. 不要给参考答案，不要给完整范文。\n2. 场景必须像真实生活里的10秒反应，不要考试作文。\n3. pocketPhrases 只能给2个最可靠的安全岛语块。\n4. npcLine 必须是对话里“对方刚刚说出的一句英文”，自然触发学习者完成任务；不要替学习者说答案。\n5. mission 必须极度简短——中文不超过15个字。用户只有3秒阅读时间，必须是命令式短语，如「解释你的操作，指出屏幕变化」而非「在10秒内，按顺序向同事解释…」。
6. 只输出 JSON。\n\n# JSON schema\n{\n  "setup": "一到两句话，包含地点、对象、小麻烦或时间压力",\n  "mission": "极度简短的中文命令，不超过15字。如「解释操作，指出变化」",\n  "npcLine": "one short natural English line from the other person, immediately before the learner responds",\n  "pocketPhrases": ["chunk 1", "chunk 2"],\n  "taskTitle": "${task.title}"\n}`;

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
    npcLine: String(parsed.npcLine || 'What would you like to say?'),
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

  const textPrompt = `# Role\n你是一个严厉但保护学习者信心的英语口语教练。你不提供完美范文、不做diff，只检查任务是否完成、流畅度和一个最小升级点。\n\n# Context\n任务：${task.title}\n任务来源线索：${task.source}\n原始任务说明：${task.sample}\n场景：${scene.setup}\n对方上一句话：${scene.npcLine || '(none)'}\n10秒意图：${scene.mission}\n安全岛语块：${(scene.pocketPhrases || task.chunks).join(' / ')}\n可选手动转录提示：${transcriptHint || '(none)'}\n\n# What to do\n请先尽量转写我的音频，保留 um/uh/重复/自我修正。然后基于场景意图给反馈。\n\n# Absolute constraints\n1. 绝对不要给完整参考答案或完整重写。\n2. The ONE Upgrade 只能给一个高频 chunk（replacement）。同时给出该场景下完整的自然回应句（fullSentence），用于发音示范。\n3. 反馈短、具体、可马上练。\n4. 只输出一个合法 JSON object。不要 markdown，不要解释，不要代码块，不要尾随逗号。\n5. 所有 key 必须使用双引号；score 必须是 0 到 100 的整数。\n\n# Required JSON shape\n{\n  "transcript": "audio transcript with fillers if possible",\n  "goalCheck": "Pass|Fail|Needs work",\n  "goalReason": "one short sentence in Chinese",\n  "fluencyCheck": "one concrete diagnosis in Chinese",\n  "oneUpgrade": {"original": "one awkward phrase or habit", "replacement": "one natural chunk", "fullSentence": "complete natural sentence the learner should say", "drill": "one tiny drill in Chinese"},\n  "habitWhisper": "one micro habit about wording/pronunciation/rhythm in Chinese",\n  "score": 0\n}`;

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
      fullSentence: String(parsed.oneUpgrade?.fullSentence || ''),
      drill: String(parsed.oneUpgrade?.drill || '')
    },
    habitWhisper: String(parsed.habitWhisper || ''),
    score: Math.max(0, Math.min(100, Number(parsed.score || 0))),
    model: DEFAULT_AUDIO_MODEL
  };
}

async function evaluateTranscriptWithAI({ key, task, scene, transcript, transcriptHint }) {
  const textPrompt = `# Role\n你是一个严厉但保护学习者信心的英语口语教练。你不提供完美范文、不做diff，只检查任务是否完成、流畅度和一个最小升级点。\n\n# Context\n任务：${task.title}\n任务来源线索：${task.source}\n原始任务说明：${task.sample}\n场景：${scene.setup}\n对方上一句话：${scene.npcLine || '(none)'}\n10秒意图：${scene.mission}\n安全岛语块：${(scene.pocketPhrases || task.chunks).join(' / ')}\n真实音频转写：${transcript || '(empty)'}\n可选手动补充提示：${transcriptHint || '(none)'}\n\n# What to do\n只基于“真实音频转写”评估。不要编造用户没说过的话。如果转写很短或不清楚，就如实指出。\n\n# Absolute constraints\n1. 绝对不要给完整参考答案或完整重写。\n2. The ONE Upgrade 只能给一个高频 chunk。\n3. 反馈短、具体、可马上练。\n4. transcript 字段必须原样保留上面的真实音频转写，不要改写成示范答案。\n5. 只输出一个合法 JSON object。不要 markdown，不要解释，不要代码块，不要尾随逗号。\n\n# Required JSON shape\n{\n  "transcript": "${String(transcript || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}",\n  "goalCheck": "Pass|Fail|Needs work",\n  "goalReason": "one short sentence in Chinese",\n  "fluencyCheck": "one concrete diagnosis in Chinese",\n  "oneUpgrade": {"original": "one awkward phrase or habit from transcript", "replacement": "one natural chunk", "fullSentence": "complete natural sentence version", "drill": "one tiny drill in Chinese"},\n  "habitWhisper": "one micro habit about wording/pronunciation/rhythm in Chinese",\n  "score": 0\n}`;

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
      fullSentence: String(parsed.oneUpgrade?.fullSentence || ''),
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
      accessRequired: accessControlEnabled(),
      authenticated: isAuthenticatedRequest(req),
      hasServerKey: Boolean(getKey()),
      hasTtsKey: hasTtsConfig(),
      hasSttKey: Boolean(getSttKey()),
      ttsProvider: TTS_PROVIDER,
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

  if (pathname === '/api/auth') {
    if (req.method === 'GET') {
      return send(res, 200, {
        accessRequired: accessControlEnabled(),
        authenticated: isAuthenticatedRequest(req)
      });
    }
    if (req.method === 'DELETE') {
      return send(res, 200, { ok: true }, { 'Set-Cookie': clearAuthCookieHeader(req) });
    }
    if (req.method === 'POST') {
      if (!accessControlEnabled()) return send(res, 200, { ok: true, accessRequired: false });
      const body = await readJson(req);
      // share card QR bypass: verify signed share token, not a static string
      if (body.shareToken) {
        if (!verifyShareToken(body.shareToken)) {
          return send(res, 401, {
            error: '分享链接已过期或无效。请让朋友重新分享。',
            accessRequired: true,
            authenticated: false
          });
        }
        return send(res, 200, {
          ok: true,
          accessRequired: true,
          authenticated: true,
          expiresIn: AUTH_TTL_SECONDS
        }, { 'Set-Cookie': authCookieHeader(req, createAccessToken()) });
      }
      const code = String(body.code || '').trim();
      if (!code || !timingSafeStringEqual(code, ACCESS_CODE)) {
        return send(res, 401, {
          error: '访问口令不正确。',
          accessRequired: true,
          authenticated: false
        });
      }
      return send(res, 200, {
        ok: true,
        accessRequired: true,
        authenticated: true,
        expiresIn: AUTH_TTL_SECONDS
      }, { 'Set-Cookie': authCookieHeader(req, createAccessToken()) });
    }
  }

  if (req.method === 'GET' && pathname === '/api/tasks') {
    return send(res, 200, { tasks, units: unitsSummary() });
  }

  if (req.method === 'POST' && pathname === '/api/scene') {
    if (!requireApiAuth(req, res)) return;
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
    if (!requireApiAuth(req, res)) return;
    const body = await readJson(req);
    const text = String(body.text || '').trim().slice(0, 1200);
    if (!text) return send(res, 400, { error: '缺少要朗读的文本。' });
    if (!hasTtsConfig()) {
      const missing = TTS_PROVIDER === 'volcengine'
        ? '未配置火山 TTS：请设置 VOLCENGINE_TTS_API_KEY（也可继续填在 VOLCENGINE_TTS_ACCESS_TOKEN）。'
        : '未配置 TTS_API_KEY / LLM_API_KEY，无法生成题目朗读。';
      return send(res, 503, { error: missing });
    }

    try {
      const audio = await createSpeech({ text });
      res.writeHead(200, {
        'Content-Type': audio.contentType,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Content-Length': audio.buffer.length
      });
      return res.end(audio.buffer);
    } catch (error) {
      return send(res, error.status && error.status < 500 ? error.status : 502, {
        error: error.message,
        hint: TTS_PROVIDER === 'volcengine'
          ? '请确认火山语音合成大模型已开通，并且 VOLCENGINE_TTS_API_KEY / VOLCENGINE_TTS_RESOURCE_ID / TTS_VOICE 匹配当前账号权限。'
          : '请确认 TTS_MODEL / TTS_VOICE 是 OpenAI-compatible TTS 配置。'
      });
    }
  }

  if (req.method === 'POST' && pathname === '/api/evaluate') {
    if (!requireApiAuth(req, res)) return;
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
        try {
          const transcript = await transcribeAudioWithAI({ key: sttKey, audioBase64, audioMime });
          if (isTranscriptGarbled(transcript)) {
            return send(res, 200, {
              evaluation: {
                transcript: '(录音为空或无声，请重新录音)',
                goalCheck: 'No audio',
                goalReason: '没有检测到有效语音内容。请确认麦克风正常，开口说英语后重新录音。',
                fluencyCheck: '',
                oneUpgrade: { original: '', replacement: task.chunks[0] || 'Try saying something simple.', drill: '下次录音时请确保在安静环境下对着麦克风说英语。' },
                habitWhisper: '',
                score: 0,
                model: 'silence-detected'
              },
              warning: '录音为空或无声，请重新录音。'
            });
          }
          const evaluation = await evaluateTranscriptWithAI({ key, task, scene, transcript, transcriptHint });
          return send(res, 200, { evaluation });
        } catch (sttError) {
          // STT failed (likely endpoint not available on Vercel) — fall through to direct audio eval
          if (!/^(1|true|yes)$/i.test(process.env.DISABLE_AUDIO_FALLBACK || '')) {
            console.warn('STT failed, falling back to direct audio evaluation:', sttError.message);
            const evaluation = await evaluateWithAI({ key, task, scene, audioBase64, audioMime, transcriptHint });
            return send(res, 200, { evaluation, warning: `STT 不可用，已用音频直评：${sttError.message}` });
          }
          throw sttError;
        }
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

  if (req.method === 'POST' && pathname === '/api/share-token') {
    if (!requireApiAuth(req, res)) return;
    if (!accessControlEnabled()) return send(res, 200, { token: '', accessRequired: false });
    return send(res, 200, { token: createShareToken() });
  }

  if (req.method === 'POST' && pathname === '/api/jd-sniper') {
    if (!requireApiAuth(req, res)) return;
    const body = await readJson(req);
    const jdText = String(body.jdText || '').trim().slice(0, 3000);
    if (jdText.length < 30) return send(res, 400, { error: 'JD 内容太短，请贴入完整的岗位描述（至少 30 个字符）。' });
    const resumeText = String(body.resumeText || '').trim().slice(0, 2000);
    const key = getKey();
    if (!key) return send(res, 503, { error: '未配置 LLM_API_KEY，无法生成靶向面试场景。' });

    try {
      const prompt = `# Role\n你是一个外企面试官，专门针对 JD 中的核心要求设计英文压力追问。\n\n# Input\nJD: ${jdText.replace(/\n/g, ' ').slice(0, 2400)}\n候选人背景: ${resumeText.replace(/\n/g, ' ').slice(0, 1600) || '未提供'}\n\n# Task\n1. 从 JD 中提取 3 个核心能力要求（英文短标签，如 "Cross-functional communication"）\n2. 为每个要求生成一个刁钻但合理的英文压力追问（10 秒内能回答的长度）\n3. 追问要有深度挖掘倾向，如追问经历细节、失败教训、矛盾处理等\n4. 每个场景附 2 个安全岛语块帮用户快速组句\n\n# Output: JSON only\n{\n  "requirements": ["requirement 1", "requirement 2", "requirement 3"],\n  "scenes": [\n    {\n      "requirement": "requirement 1",\n      "scene": {\n        "setup": "面试场景中文描述，包含面试官人设和时间压力",\n        "mission": "10秒内要完成的沟通意图（中文）",\n        "npcLine": "面试官的英文追问（一句自然口语）",\n        "pocketPhrases": ["chunk 1", "chunk 2"]\n      }\n    }\n  ]\n}`;

      const json = await openrouterChat({
        key,
        model: DEFAULT_SCENE_MODEL,
        messages: [
          { role: 'system', content: 'You return ONLY a valid compact JSON object. No markdown.' },
          { role: 'user', content: prompt }
        ],
        responseFormat: { type: 'json_object' }
      });
      const content = json.choices?.[0]?.message?.content || '';
      const parsed = extractJson(content);
      const requirements = Array.isArray(parsed.requirements) ? parsed.requirements.slice(0, 3).map(String) : [];
      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 3) : [];
      const scenes = rawScenes.map((item, i) => ({
        task: {
          id: `jd-sniper-${Date.now()}-${i}`,
          unit: -1,
          level: 'B2',
          title: item.requirement || requirements[i] || `Interview Q${i + 1}`,
          source: `JD 靶向狙击 · ${requirements[i] || '核心要求'}`,
          sample: `面试场景：${item.scene?.setup || ''}`,
          chunks: Array.isArray(item.scene?.pocketPhrases) ? item.scene.pocketPhrases.slice(0, 2).map(String) : ['Let me think about that.', 'In my experience...'],
          languagePoints: ['pressure interview response', '10-second structure']
        },
        scene: {
          setup: String(item.scene?.setup || requirements[i] || ''),
          mission: String(item.scene?.mission || `回应面试官的追问：${item.scene?.npcLine || ''}`),
          npcLine: String(item.scene?.npcLine || 'Tell me more about that.'),
          pocketPhrases: Array.isArray(item.scene?.pocketPhrases) ? item.scene.pocketPhrases.slice(0, 2).map(String) : ['Let me give you an example.', 'The key challenge was...'],
          taskTitle: item.requirement || requirements[i] || 'Interview',
          generatedBy: 'jd-sniper'
        }
      }));

      return send(res, 200, { requirements, scenes });
    } catch (error) {
      return send(res, error.status && error.status < 500 ? error.status : 502, {
        error: `JD 场景生成失败：${error.message}`,
        hint: '请确认 LLM_API_KEY 有效，且模型支持 JSON 输出。'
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
  TTS_PROVIDER,
  TTS_API_ENDPOINT_URL,
  STT_API_ENDPOINT_URL,
  DEFAULT_TTS_MODEL,
  DEFAULT_TTS_VOICE,
  DEFAULT_STT_MODEL
};
