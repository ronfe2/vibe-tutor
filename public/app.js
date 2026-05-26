const $ = (id) => document.getElementById(id);

const state = {
  config: null,
  tasks: [],
  currentTask: null,
  currentScene: null,
  recorder: null,
  audioBlob: null,
  audioMime: 'audio/wav',
  sceneTtsAudio: null,
  sceneTtsUrl: '',
  countdownTimer: null,
  recordTimer: null,
  recordingStartedAt: 0
};

const els = {
  keyStatus: $('keyStatus'),
  drawModeSelect: $('drawModeSelect'),
  taskSelect: $('taskSelect'),
  taskSelectLabel: $('taskSelectLabel'),
  difficultySelect: $('difficultySelect'),
  taskCountText: $('taskCountText'),
  primeMicBtn: $('primeMicBtn'),
  startRoundBtn: $('startRoundBtn'),
  micHint: $('micHint'),
  scenePanel: $('scenePanel'),
  sceneSetup: $('sceneSetup'),
  sceneMission: $('sceneMission'),
  sceneModel: $('sceneModel'),
  pocketPhrases: $('pocketPhrases'),
  revealMissionBtn: $('revealMissionBtn'),
  recorderPanel: $('recorderPanel'),
  timerRing: $('timerRing'),
  timerText: $('timerText'),
  timerCaption: $('timerCaption'),
  waveCanvas: $('waveCanvas'),
  stopBtn: $('stopBtn'),
  retryBtn: $('retryBtn'),
  playbackPanel: $('playbackPanel'),
  audioPlayback: $('audioPlayback'),
  transcriptHint: $('transcriptHint'),
  evaluateBtn: $('evaluateBtn'),
  feedbackPanel: $('feedbackPanel'),
  scoreText: $('scoreText'),
  transcriptText: $('transcriptText'),
  goalCheck: $('goalCheck'),
  goalReason: $('goalReason'),
  fluencyCheck: $('fluencyCheck'),
  upgradeReplacement: $('upgradeReplacement'),
  upgradeDrill: $('upgradeDrill'),
  upgradeOriginal: $('upgradeOriginal'),
  habitWhisper: $('habitWhisper'),
  nextRoundBtn: $('nextRoundBtn'),
  toast: $('toast'),
  loading: $('loading'),
  loadingText: $('loadingText')
};

function showToast(message, ms = 2800) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.add('hidden'), ms);
}

function setLoading(on, text = '处理中…') {
  els.loadingText.textContent = text;
  els.loading.classList.toggle('hidden', !on);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || json.message || `HTTP ${res.status}`);
  return json;
}

function renderKeyStatus() {
  if (state.config?.hasServerKey) {
    els.keyStatus.textContent = 'AI 已连接';
    els.keyStatus.className = 'status-pill ok';
  } else {
    els.keyStatus.textContent = '未配置 AI：本地回退';
    els.keyStatus.className = 'status-pill warn';
  }
}

function loadPrefs() {
  const savedMode = localStorage.getItem('sprint_draw_mode') || 'all';
  if ([...els.drawModeSelect.options].some(o => o.value === savedMode)) els.drawModeSelect.value = savedMode;
  els.difficultySelect.value = localStorage.getItem('sprint_difficulty') || 'normal';
  const savedTaskId = localStorage.getItem('sprint_task_id') || '';
  if (savedTaskId && [...els.taskSelect.options].some(o => o.value === savedTaskId)) els.taskSelect.value = savedTaskId;
  updateTaskSelectState();
}

function savePrefs() {
  localStorage.setItem('sprint_draw_mode', els.drawModeSelect.value);
  localStorage.setItem('sprint_difficulty', els.difficultySelect.value);
  if (els.taskSelect.value) localStorage.setItem('sprint_task_id', els.taskSelect.value);
}

function renderDrawModes(units = []) {
  const options = ['<option value="all">自由随机 · 全部任务</option>'];
  for (const item of units) options.push(`<option value="unit:${item.unit}">Unit ${item.unit} 随机 · ${item.count} 题</option>`);
  options.push('<option value="task">指定任务 · 使用任务列表</option>');
  els.drawModeSelect.innerHTML = options.join('');
  els.taskCountText.textContent = state.config?.taskCount ? `${state.config.taskCount} 个任务` : '';
}

function renderTaskSelect(tasks = []) {
  const byUnit = new Map();
  for (const task of tasks) {
    if (!byUnit.has(task.unit)) byUnit.set(task.unit, []);
    byUnit.get(task.unit).push(task);
  }
  const chunks = ['<option value="">选择一个具体任务…</option>'];
  for (const [unit, unitTasks] of [...byUnit.entries()].sort((a, b) => a[0] - b[0])) {
    chunks.push(`<optgroup label="Unit ${unit}">`);
    for (const task of unitTasks) chunks.push(`<option value="${escapeHtml(task.id)}">Unit ${task.unit} · ${escapeHtml(task.title)}</option>`);
    chunks.push('</optgroup>');
  }
  els.taskSelect.innerHTML = chunks.join('');
}

function updateTaskSelectState() {
  const isTaskMode = els.drawModeSelect.value === 'task';
  els.taskSelect.disabled = !isTaskMode;
  els.taskSelectLabel.textContent = isTaskMode ? '任务列表（本轮将使用你选择的任务）' : '任务列表（选择“指定任务”时使用）';
  els.taskSelect.classList.toggle('disabled-select', !isTaskMode);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
}

function currentDrawScope() {
  const value = els.drawModeSelect.value || 'all';
  if (value.startsWith('unit:')) return { unit: value.slice(5), taskId: '', mode: 'random' };
  if (value === 'task') return { unit: 'all', taskId: els.taskSelect.value, mode: 'random' };
  return { unit: 'all', taskId: '', mode: 'random' };
}

function lastTaskKey() {
  return `sprint_last_task_${els.drawModeSelect.value}`;
}

function renderScene(scene) {
  els.scenePanel.classList.remove('hidden');
  els.sceneSetup.textContent = scene.setup;
  els.sceneMission.textContent = scene.mission;
  els.sceneModel.textContent = scene.generatedBy ? `by ${scene.generatedBy}` : '';
  const phrases = (scene.pocketPhrases || []).slice(0, 2);
  els.pocketPhrases.innerHTML = phrases.length
    ? `<details class="hint-details">
        <summary>💡 安全岛语块 / hints（需要时点开）</summary>
        ${phrases.map((p, i) => `<div class="phrase"><span>Hint ${i + 1}</span>${escapeHtml(p)}</div>`).join('')}
      </details>`
    : '';
  els.sceneMission.closest('.scene-block')?.classList.add('hidden');
  els.pocketPhrases.classList.add('hidden');
  els.revealMissionBtn.classList.remove('hidden');
  els.revealMissionBtn.disabled = false;
  els.revealMissionBtn.textContent = '开始任务';
  els.scenePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function primeMic() {
  try {
    setLoading(true, '请求麦克风权限…');
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前浏览器不支持 getUserMedia 录音。');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    });
    state.recorder = new WavRecorder(stream, els.waveCanvas);
    await state.recorder.init();
    els.primeMicBtn.textContent = '麦克风已授权';
    els.primeMicBtn.disabled = true;
    els.startRoundBtn.disabled = false;
    els.micHint.textContent = '准备好了。点击“开始本轮”后先生成场景设定；再点“开始任务”揭晓任务、倒计时 3 秒并自动录音。';
    showToast('麦克风已就绪');
  } catch (error) {
    showToast(error.message, 4200);
  } finally {
    setLoading(false);
  }
}

async function startRound() {
  try {
    if (!state.recorder) return showToast('请先授权麦克风。');
    clearTimers();
    hideAfterSetup();
    setLoading(true, '生成真实微场景…');
    savePrefs();
    const scope = currentDrawScope();
    if (els.drawModeSelect.value === 'task' && !scope.taskId) {
      setLoading(false);
      return showToast('请先在任务列表里选择一个具体任务。');
    }
    const body = {
      unit: scope.unit,
      taskId: scope.taskId,
      mode: scope.mode,
      previousTaskId: localStorage.getItem(lastTaskKey()) || '',
      difficulty: els.difficultySelect.value
    };
    const data = await api('/api/scene', { method: 'POST', body: JSON.stringify(body) });
    state.currentTask = data.task;
    state.currentScene = data.scene;
    if (data.task?.id) localStorage.setItem(lastTaskKey(), data.task.id);
    if (data.warning) showToast(data.warning, 4200);
    renderScene(data.scene);
    setLoading(false);
    showToast('先看场景设定；准备好后点击“开始任务”。', 3200);
  } catch (error) {
    setLoading(false);
    showToast(error.message, 4200);
  }
}

async function revealMissionAndStart() {
  if (!state.currentScene || !state.recorder) return showToast('请先开始本轮并授权麦克风。');
  els.sceneMission.closest('.scene-block')?.classList.remove('hidden');
  els.pocketPhrases.classList.remove('hidden');
  els.revealMissionBtn.disabled = true;
  els.revealMissionBtn.textContent = '任务已开始';
  await playSceneThenCountdown(state.currentScene, { textScope: 'mission' });
}

function hideAfterSetup() {
  els.scenePanel.classList.add('hidden');
  els.recorderPanel.classList.add('hidden');
  els.playbackPanel.classList.add('hidden');
  els.feedbackPanel.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  els.stopBtn.classList.add('hidden');
  els.revealMissionBtn.classList.add('hidden');
  clearSceneTts();
  if (state.audioBlob && els.audioPlayback.src) URL.revokeObjectURL(els.audioPlayback.src);
  state.audioBlob = null;
  els.transcriptHint.value = '';
}

function buildSceneTtsText(scene, textScope = 'all') {
  const setup = String(scene?.setup || '').trim();
  const mission = String(scene?.mission || '').trim();
  const phrases = (scene?.pocketPhrases || []).slice(0, 2).filter(Boolean).join('。');
  if (textScope === 'mission') {
    return [
      mission ? `你的十秒任务：${mission}` : '',
      phrases ? `安全岛语块：${phrases}` : ''
    ].filter(Boolean).join('。');
  }
  return [
    setup ? `场景设定：${setup}` : '',
    mission ? `你的十秒任务：${mission}` : '',
    phrases ? `安全岛语块：${phrases}` : ''
  ].filter(Boolean).join('。');
}

async function fetchSceneTts(text) {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text })
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || json.message || `TTS HTTP ${res.status}`);
  }
  const blob = await res.blob();
  if (!blob.size) throw new Error('TTS 返回了空音频。');
  return blob;
}

function clearSceneTts() {
  if (state.sceneTtsAudio) {
    try {
      state.sceneTtsAudio.pause();
      state.sceneTtsAudio.src = '';
    } catch (_) {}
  }
  if (state.sceneTtsUrl) URL.revokeObjectURL(state.sceneTtsUrl);
  state.sceneTtsAudio = null;
  state.sceneTtsUrl = '';
}

function waitForAudioEnded(audio) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      resolve(ok);
    };
    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    audio.play().catch(() => done(false));
  });
}

async function playSceneThenCountdown(scene, { textScope = 'all' } = {}) {
  els.recorderPanel.classList.remove('hidden');
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  setTimerProgress(0, '🔊');
  els.timerCaption.textContent = '正在生成题目朗读，听完后再开始 3 秒倒计时。';
  els.recorderPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  try {
    setLoading(true, '生成题目朗读…');
    clearSceneTts();
    const audioBlob = await fetchSceneTts(buildSceneTtsText(scene, textScope));
    setLoading(false);
    state.sceneTtsUrl = URL.createObjectURL(audioBlob);
    state.sceneTtsAudio = new Audio(state.sceneTtsUrl);
    els.timerCaption.textContent = '正在朗读题目：听完马上进入 3 秒准备。';
    const played = await waitForAudioEnded(state.sceneTtsAudio);
    clearSceneTts();
    if (!played) {
      showToast('题目朗读播放失败，直接进入倒计时。', 3200);
      await new Promise(resolve => setTimeout(resolve, 600));
    }
  } catch (error) {
    setLoading(false);
    showToast(`题目朗读失败，直接进入倒计时：${error.message}`, 4200);
    await new Promise(resolve => setTimeout(resolve, 800));
  }

  await runCountdownThenRecord();
}

async function runCountdownThenRecord() {
  els.recorderPanel.classList.remove('hidden');
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  els.timerCaption.textContent = '准备中：把第一个安全岛语块放到嘴边。';
  els.recorderPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  let left = 3;
  setTimerProgress(0, String(left));
  await beep(540, 0.06);
  state.countdownTimer = setInterval(async () => {
    left -= 1;
    setTimerProgress(((3 - left) / 3) * 100, String(Math.max(left, 0)));
    if (left > 0) await beep(540, 0.04);
    if (left <= 0) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
      await startRecording();
    }
  }, 1000);
}

async function startRecording() {
  try {
    await state.recorder.start();
    state.recordingStartedAt = Date.now();
    els.stopBtn.classList.remove('hidden');
    els.timerCaption.textContent = '正在录音：别追求完美，先让对方听懂。';
    await beep(880, 0.08);
    state.recordTimer = setInterval(() => {
      const elapsed = (Date.now() - state.recordingStartedAt) / 1000;
      const remain = Math.max(0, 10 - elapsed);
      setTimerProgress((elapsed / 10) * 100, remain.toFixed(1));
      if (elapsed >= 10) stopRecording();
    }, 80);
  } catch (error) {
    showToast(`录音启动失败：${error.message}`, 4200);
    els.retryBtn.classList.add('hidden');
  }
}

async function stopRecording() {
  if (!state.recorder?.recording) return;
  clearInterval(state.recordTimer);
  state.recordTimer = null;
  const { blob, mime } = await state.recorder.stop();
  state.audioBlob = blob;
  state.audioMime = mime;
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  els.timerCaption.textContent = '录音完成。正在自动提交给 AI 反馈…';
  setTimerProgress(100, 'OK');
  await beep(330, 0.08);

  if (els.audioPlayback.src) URL.revokeObjectURL(els.audioPlayback.src);
  els.audioPlayback.src = URL.createObjectURL(blob);
  els.playbackPanel.classList.add('hidden');
  await evaluateAudio();
}

function clearTimers() {
  if (state.countdownTimer) clearInterval(state.countdownTimer);
  if (state.recordTimer) clearInterval(state.recordTimer);
  state.countdownTimer = null;
  state.recordTimer = null;
}

function setTimerProgress(percent, text) {
  els.timerRing.style.setProperty('--progress', `${Math.max(0, Math.min(100, percent))}%`);
  els.timerText.textContent = text;
}

async function evaluateAudio() {
  try {
    if (!state.audioBlob) return showToast('还没有录音。');
    setLoading(true, 'AI 正在听你的录音…');
    const audioBase64 = await blobToBase64(state.audioBlob);
    const body = {
      taskId: state.currentTask.id,
      scene: state.currentScene,
      audioBase64,
      audioMime: state.audioMime,
      transcriptHint: els.transcriptHint.value.trim()
    };
    const data = await api('/api/evaluate', { method: 'POST', body: JSON.stringify(body) });
    if (data.warning) showToast(data.warning, 4200);
    renderFeedback(data.evaluation);
  } catch (error) {
    showToast(error.message, 5200);
  } finally {
    setLoading(false);
  }
}

function renderFeedback(e) {
  els.feedbackPanel.classList.remove('hidden');
  els.scoreText.textContent = Number.isFinite(Number(e.score)) && Number(e.score) > 0 ? `${Math.round(e.score)}` : '--';
  els.transcriptText.textContent = e.transcript || '(无转写)';
  els.goalCheck.textContent = e.goalCheck || 'Needs work';
  els.goalReason.textContent = e.goalReason || '';
  els.fluencyCheck.textContent = e.fluencyCheck || '';
  els.upgradeReplacement.textContent = e.oneUpgrade?.replacement || '';
  els.upgradeDrill.textContent = e.oneUpgrade?.drill || '';
  els.upgradeOriginal.textContent = e.oneUpgrade?.original ? `针对：${e.oneUpgrade.original}` : '';
  els.habitWhisper.textContent = e.habitWhisper || '';
  els.feedbackPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]+,/, ''));
    reader.readAsDataURL(blob);
  });
}

async function beep(freq = 660, duration = 0.05) {
  try {
    const ctx = state.recorder?.audioContext || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.035;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

class WavRecorder {
  constructor(stream, canvas) {
    this.stream = stream;
    this.canvas = canvas;
    this.audioContext = null;
    this.source = null;
    this.processor = null;
    this.analyser = null;
    this.recording = false;
    this.chunks = [];
    this.animation = null;
    this.mime = 'audio/wav';
  }

  async init() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('当前浏览器不支持 AudioContext。');
    this.audioContext = new AudioCtx();
    await this.audioContext.resume();
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 2048;
    this.processor.onaudioprocess = (event) => {
      if (!this.recording) return;
      const input = event.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(input));
    };
    this.source.connect(this.analyser);
    this.analyser.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
    this.draw();
  }

  async start() {
    if (!this.audioContext) await this.init();
    if (this.audioContext.state === 'suspended') await this.audioContext.resume();
    this.chunks = [];
    this.recording = true;
  }

  async stop() {
    this.recording = false;
    const samples = mergeFloat32(this.chunks);
    const wav = encodeWav(samples, this.audioContext.sampleRate);
    return { blob: new Blob([wav], { type: this.mime }), mime: this.mime };
  }

  draw() {
    const canvas = this.canvas;
    const ctx = canvas.getContext('2d');
    const buffer = new Uint8Array(this.analyser.frequencyBinCount);
    const paint = () => {
      this.analyser.getByteTimeDomainData(buffer);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const grd = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grd.addColorStop(0, '#7c3aed');
      grd.addColorStop(1, '#06b6d4');
      ctx.lineWidth = 4;
      ctx.strokeStyle = grd;
      ctx.beginPath();
      const slice = canvas.width / buffer.length;
      for (let i = 0; i < buffer.length; i++) {
        const v = buffer[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i * slice, y);
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      this.animation = requestAnimationFrame(paint);
    };
    paint();
  }
}

function mergeFloat32(chunks) {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

function encodeWav(samples, sampleRate) {
  const bytesPerSample = 2;
  const blockAlign = bytesPerSample;
  const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample);
  const view = new DataView(buffer);
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * bytesPerSample, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * bytesPerSample, true);
  floatTo16BitPCM(view, 44, samples);
  return view;
}

function floatTo16BitPCM(view, offset, input) {
  for (let i = 0; i < input.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
}

async function init() {
  try {
    const [config, tasksData] = await Promise.all([api('/api/config'), api('/api/tasks')]);
    state.config = config;
    state.tasks = tasksData.tasks || [];
    renderKeyStatus();
    renderDrawModes(config.units || tasksData.units || []);
    renderTaskSelect(state.tasks);
    loadPrefs();
  } catch (error) {
    els.keyStatus.textContent = '配置检查失败';
    els.keyStatus.className = 'status-pill warn';
    showToast(`初始化失败：${error.message}`, 5000);
  }
}

els.drawModeSelect.addEventListener('change', () => { updateTaskSelectState(); savePrefs(); });
els.taskSelect.addEventListener('change', savePrefs);
els.difficultySelect.addEventListener('change', savePrefs);
els.primeMicBtn.addEventListener('click', primeMic);
els.startRoundBtn.addEventListener('click', startRound);
els.revealMissionBtn.addEventListener('click', revealMissionAndStart);
els.stopBtn.addEventListener('click', stopRecording);
els.retryBtn.addEventListener('click', runCountdownThenRecord);
els.evaluateBtn.addEventListener('click', evaluateAudio);
els.nextRoundBtn.addEventListener('click', () => {
  startRound();
});

window.addEventListener('beforeunload', () => {
  clearTimers();
  if (state.recorder?.stream) state.recorder.stream.getTracks().forEach(t => t.stop());
});

init();
