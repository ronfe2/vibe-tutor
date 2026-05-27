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
  recordingStartedAt: 0,
  practiceCount: 0,
  upgradeText: '',
  listeningForPractice: false
};

const els = {
  topbar: $('topbar'),
  settingsBtn: $('settingsBtn'),
  settingsPanel: $('settingsPanel'),
  closeSettingsBtn: $('closeSettingsBtn'),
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
  sceneTags: $('sceneTags'),
  sceneTagsMini: $('sceneTagsMini'),
  sceneSetup: $('sceneSetup'),
  sceneMission: $('sceneMission'),
  missionMini: $('missionMini'),
  npcLineBlock: $('npcLineBlock'),
  npcLineText: $('npcLineText'),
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
  playUpgradeBtn: $('playUpgradeBtn'),
  repeatUpgradeBtn: $('repeatUpgradeBtn'),
  practiceStatus: $('practiceStatus'),
  nextRoundBtn: $('nextRoundBtn'),
  toast: $('toast'),
  loading: $('loading'),
  loadingText: $('loadingText'),
  authGate: $('authGate'),
  authForm: $('authForm'),
  accessCodeInput: $('accessCodeInput'),
  authSubmitBtn: $('authSubmitBtn'),
  authStatus: $('authStatus')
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

function showStage(stage) {
  const panels = {
    setup: els.primeMicBtn.closest('.stage-panel'),
    scene: els.scenePanel,
    recorder: els.recorderPanel,
    playback: els.playbackPanel,
    feedback: els.feedbackPanel
  };
  for (const [name, panel] of Object.entries(panels)) {
    panel?.classList.toggle('hidden', name !== stage);
  }
  els.topbar?.classList.toggle('stage-locked', stage !== 'setup');
  if (stage !== 'setup') closeSettings();
}

function openSettings() {
  els.settingsPanel?.classList.remove('hidden');
}

function closeSettings() {
  els.settingsPanel?.classList.add('hidden');
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && json.accessRequired) showAuthGate(json.error || '请先输入访问口令。');
  if (!res.ok) throw new Error(json.error || json.message || `HTTP ${res.status}`);
  return json;
}

function isAccessLocked() {
  return Boolean(state.config?.accessRequired && !state.config?.authenticated);
}

function showAuthGate(message = '') {
  els.authGate?.classList.remove('hidden');
  if (els.authStatus) els.authStatus.textContent = message;
  setTimeout(() => els.accessCodeInput?.focus(), 40);
}

function hideAuthGate() {
  els.authGate?.classList.add('hidden');
  if (els.authStatus) els.authStatus.textContent = '';
  if (els.accessCodeInput) els.accessCodeInput.value = '';
}

async function submitAccessCode(event) {
  event?.preventDefault();
  const code = els.accessCodeInput?.value.trim() || '';
  if (!code) {
    if (els.authStatus) els.authStatus.textContent = '请输入访问口令。';
    return;
  }
  try {
    els.authSubmitBtn.disabled = true;
    if (els.authStatus) els.authStatus.textContent = '正在解锁…';
    await api('/api/auth', { method: 'POST', body: JSON.stringify({ code }) });
    hideAuthGate();
    showToast('已解锁，开始训练。');
    await init();
  } catch (error) {
    if (els.authStatus) els.authStatus.textContent = error.message;
  } finally {
    els.authSubmitBtn.disabled = false;
  }
}

function renderKeyStatus() {
  if (isAccessLocked()) {
    els.keyStatus.textContent = '需要访问口令';
    els.keyStatus.className = 'status-pill warn';
    return;
  }
  if (state.config?.hasServerKey) {
    els.keyStatus.textContent = state.config?.accessRequired ? '已解锁 · AI 已连接' : 'AI 已连接';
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

function compactSceneTags(scene) {
  const raw = String(scene?.setup || '')
    .replace(/你正在和一个真实的人处理一件小事：?/g, '')
    .replace(/重点不是完美.*$/g, '')
    .split(/[，。；;,.、\n]/)
    .map(s => s.trim())
    .filter(Boolean);
  const tags = [];
  const push = (text) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean && !tags.includes(clean)) tags.push(clean);
  };
  push(raw[0]);
  push(scene?.taskTitle || state.currentTask?.title);
  push(raw.find(s => /压力|尴尬|等|高峰|赶|几秒|快速|友好/.test(s)) || raw[1]);
  return tags.filter(Boolean).slice(0, 3);
}

function renderTags(container, tags) {
  if (!container) return;
  container.innerHTML = tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('');
}

function renderScene(scene) {
  showStage('scene');
  const tags = compactSceneTags(scene);
  renderTags(els.sceneTags, tags);
  renderTags(els.sceneTagsMini, tags);
  els.sceneSetup.textContent = tags.join('｜') || scene.setup || '真实场景';
  els.sceneMission.textContent = scene.mission;
  els.missionMini.textContent = scene.mission || '';
  els.npcLineText.textContent = scene.npcLine || '';
  els.npcLineBlock.classList.add('hidden');
  els.sceneModel.textContent = scene.generatedBy ? `by ${scene.generatedBy}` : '';
  els.pocketPhrases.innerHTML = '';
  els.sceneMission.closest('.scene-block')?.classList.add('hidden');
  els.sceneMission.closest('.mission-card')?.classList.add('hidden');
  els.pocketPhrases.classList.add('hidden');
  els.revealMissionBtn.classList.remove('hidden');
  els.revealMissionBtn.disabled = false;
  els.revealMissionBtn.textContent = '开始任务';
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
    return true;
  } catch (error) {
    showToast(error.message, 4200);
    return false;
  } finally {
    setLoading(false);
  }
}

async function startEntryFlow() {
  if (isAccessLocked()) {
    showAuthGate('请输入访问口令后再使用 AI 训练。');
    return;
  }
  els.primeMicBtn.disabled = true;
  try {
    if (!state.recorder) {
      const ok = await primeMic();
      if (!ok) return;
    }
    await startRound();
  } finally {
    if (!state.currentScene) els.primeMicBtn.disabled = false;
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
    let setupAudio = null;
    try {
      setLoading(true, '生成场景设定朗读…');
      setupAudio = await fetchSceneTts(buildSceneSetupTtsText(data.scene));
    } catch (ttsError) {
      showToast(`场景设定朗读失败，先展示文字：${ttsError.message}`, 4200);
    }
    renderScene(data.scene);
    setLoading(false);
    if (setupAudio) playPreparedTts(setupAudio, { failMessage: '场景设定朗读播放失败。' });
    showToast(setupAudio ? '先听场景设定；准备好后点击“开始任务”。' : '先看场景设定；准备好后点击“开始任务”。', 3200);
  } catch (error) {
    setLoading(false);
    showStage('setup');
    els.primeMicBtn.disabled = false;
    els.primeMicBtn.innerHTML = '<span>抽取生存场景</span><small>再试一次。</small>';
    showToast(error.message, 4200);
  }
}

async function revealMissionAndStart() {
  if (!state.currentScene || !state.recorder) return showToast('请先开始本轮并授权麦克风。');
  els.revealMissionBtn.disabled = true;
  els.revealMissionBtn.textContent = '准备对话…';
  await playNpcLineThenRevealMission(state.currentScene);
}

function hideAfterSetup() {
  els.scenePanel.classList.add('hidden');
  els.recorderPanel.classList.add('hidden');
  els.playbackPanel.classList.add('hidden');
  els.feedbackPanel.classList.add('hidden');
  els.npcLineBlock?.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  els.stopBtn.classList.add('hidden');
  els.revealMissionBtn.classList.add('hidden');
  clearSceneTts();
  if (state.audioBlob && els.audioPlayback.src) URL.revokeObjectURL(els.audioPlayback.src);
  state.audioBlob = null;
  state.practiceCount = 0;
  state.upgradeText = '';
  state.listeningForPractice = false;
  if (els.nextRoundBtn) {
    els.nextRoundBtn.disabled = true;
    els.nextRoundBtn.textContent = '完成跟读后解锁下一轮';
  }
  if (els.practiceStatus) {
    els.practiceStatus.textContent = '跟读通过 3 次后，开启下一轮。';
    els.practiceStatus.className = 'practice-status';
  }
  if (els.repeatUpgradeBtn) {
    els.repeatUpgradeBtn.disabled = false;
    els.repeatUpgradeBtn.textContent = '跟读 1/3';
  }
  els.transcriptHint.value = '';
}

function buildSceneSetupTtsText(scene) {
  const setup = String(scene?.setup || '').trim();
  return setup ? `场景设定：${setup}` : '';
}

function buildNpcLineTtsText(scene) {
  return String(scene?.npcLine || '').trim();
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
    body: JSON.stringify({ text }),
    credentials: 'same-origin'
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && json.accessRequired) showAuthGate(json.error || '请先输入访问口令。');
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

function playPreparedTts(audioBlob, { failMessage } = {}) {
  clearSceneTts();
  state.sceneTtsUrl = URL.createObjectURL(audioBlob);
  state.sceneTtsAudio = new Audio(state.sceneTtsUrl);
  const audio = state.sceneTtsAudio;
  audio.onended = () => {
    if (state.sceneTtsAudio === audio) clearSceneTts();
  };
  audio.onerror = () => {
    if (failMessage) showToast(failMessage, 3200);
    if (state.sceneTtsAudio === audio) clearSceneTts();
  };
  audio.play().catch(() => {
    if (failMessage) showToast(failMessage, 3200);
    if (state.sceneTtsAudio === audio) clearSceneTts();
  });
  return audio;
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

function revealMissionForCountdown() {
  els.sceneMission.closest('.scene-block')?.classList.remove('hidden');
  els.sceneMission.closest('.mission-card')?.classList.remove('hidden');
  els.pocketPhrases.classList.add('hidden');
  els.revealMissionBtn.textContent = '任务已开始';
  els.revealMissionBtn.disabled = true;
}

async function playNpcLineThenRevealMission(scene) {
  clearSceneTts();
  try {
    setLoading(true, '生成对方上一句话朗读…');
    const npcLine = buildNpcLineTtsText(scene);
    if (!npcLine) throw new Error('本轮场景缺少 NPC 上一句话。');
    const audioBlob = await fetchSceneTts(npcLine);
    setLoading(false);

    els.npcLineText.textContent = npcLine;
    els.npcLineBlock.classList.remove('hidden');
    state.sceneTtsUrl = URL.createObjectURL(audioBlob);
    state.sceneTtsAudio = new Audio(state.sceneTtsUrl);
    els.revealMissionBtn.textContent = '对方正在说话…';
    const played = await waitForAudioEnded(state.sceneTtsAudio);
    clearSceneTts();
    if (!played) {
      showToast('对方上一句话播放失败，直接揭晓任务。', 3200);
      await new Promise(resolve => setTimeout(resolve, 600));
    }
  } catch (error) {
    setLoading(false);
    showToast(`对方上一句话朗读失败，直接揭晓任务：${error.message}`, 4200);
    await new Promise(resolve => setTimeout(resolve, 800));
  }

  revealMissionForCountdown();
  await new Promise(resolve => setTimeout(resolve, 850));
  await runCountdownThenRecord();
}

async function playSceneThenCountdown(scene, { textScope = 'all' } = {}) {
  showStage('recorder');
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  setTimerProgress(0, '🔊');
  els.timerCaption.textContent = '正在生成题目朗读，听完后再开始 3 秒倒计时。';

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
  showStage('recorder');
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');
  els.timerCaption.textContent = '准备中。';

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
  showStage('feedback');
  els.scoreText.textContent = Number.isFinite(Number(e.score)) && Number(e.score) > 0 ? `${Math.round(e.score)}` : '--';
  els.transcriptText.textContent = e.transcript || '(无转写)';
  els.goalCheck.textContent = e.goalCheck || 'Needs work';
  els.goalReason.textContent = e.goalReason || '';
  els.fluencyCheck.textContent = e.fluencyCheck || '';
  state.upgradeText = (e.oneUpgrade?.replacement || '').trim();
  els.upgradeReplacement.textContent = state.upgradeText || 'Say it shorter.';
  els.upgradeDrill.textContent = e.oneUpgrade?.drill || '';
  els.upgradeOriginal.textContent = e.oneUpgrade?.original ? `针对：${e.oneUpgrade.original}` : '';
  els.habitWhisper.textContent = e.habitWhisper || '';
  resetUpgradePractice();
}

function resetUpgradePractice() {
  state.practiceCount = 0;
  state.listeningForPractice = false;
  els.nextRoundBtn.disabled = true;
  els.nextRoundBtn.textContent = '完成跟读后解锁下一轮';
  els.repeatUpgradeBtn.disabled = false;
  els.repeatUpgradeBtn.textContent = '跟读 1/3';
  els.practiceStatus.className = 'practice-status';
  els.practiceStatus.textContent = '跟读通过 3 次后，开启下一轮。';
}

async function playUpgradePronunciation() {
  const text = state.upgradeText || els.upgradeReplacement.textContent.trim();
  if (!text) return showToast('还没有可播放的升级语块。');
  try {
    els.playUpgradeBtn.disabled = true;
    els.playUpgradeBtn.textContent = '生成发音…';
    const audioBlob = await fetchSceneTts(text);
    els.playUpgradeBtn.textContent = '正在播放…';
    const audio = playPreparedTts(audioBlob, { failMessage: '标准发音播放失败。' });
    audio.onended = () => {
      if (state.sceneTtsAudio === audio) clearSceneTts();
      els.playUpgradeBtn.disabled = false;
      els.playUpgradeBtn.textContent = '▶ AI 标准发音';
    };
    audio.onerror = () => {
      if (state.sceneTtsAudio === audio) clearSceneTts();
      els.playUpgradeBtn.disabled = false;
      els.playUpgradeBtn.textContent = '▶ AI 标准发音';
    };
  } catch (error) {
    els.playUpgradeBtn.disabled = false;
    els.playUpgradeBtn.textContent = '▶ AI 标准发音';
    showToast(`标准发音生成失败：${error.message}`, 3600);
  }
}

function normalizeSpeechText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPracticePass(spoken, target) {
  const s = normalizeSpeechText(spoken);
  const t = normalizeSpeechText(target);
  if (!s || !t) return false;
  if (s.includes(t) || t.includes(s)) return true;
  const targetWords = t.split(' ').filter(w => w.length > 1);
  if (!targetWords.length) return false;
  const spokenSet = new Set(s.split(' '));
  const hit = targetWords.filter(w => spokenSet.has(w)).length;
  return hit / targetWords.length >= 0.6;
}

function markPracticePass(source = 'recognized') {
  state.practiceCount = Math.min(3, state.practiceCount + 1);
  els.practiceStatus.className = 'practice-status';
  els.practiceStatus.textContent = source === 'fallback'
    ? `已完成 ${state.practiceCount}/3。当前浏览器不支持英文识别，按跟读完成计入。`
    : `通过 ${state.practiceCount}/3。`;
  if (state.practiceCount >= 3) {
    els.repeatUpgradeBtn.textContent = '已完成 3/3';
    els.repeatUpgradeBtn.disabled = true;
    els.nextRoundBtn.disabled = false;
    els.nextRoundBtn.textContent = '下一轮';
  } else {
    els.repeatUpgradeBtn.textContent = `跟读 ${state.practiceCount + 1}/3`;
  }
}

async function repeatUpgradeOnce() {
  if (state.listeningForPractice || state.practiceCount >= 3) return;
  const target = state.upgradeText || els.upgradeReplacement.textContent.trim();
  if (!target) return showToast('还没有可跟读的升级语块。');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    state.listeningForPractice = true;
    els.repeatUpgradeBtn.disabled = true;
    els.repeatUpgradeBtn.textContent = '跟读中…';
    els.practiceStatus.className = 'practice-status warn';
    els.practiceStatus.textContent = '浏览器不支持英文识别。请大声跟读，1.5 秒后计入一次。';
    await new Promise(resolve => setTimeout(resolve, 1500));
    state.listeningForPractice = false;
    els.repeatUpgradeBtn.disabled = false;
    markPracticePass('fallback');
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;
  recognition.continuous = false;
  state.listeningForPractice = true;
  els.repeatUpgradeBtn.disabled = true;
  els.repeatUpgradeBtn.textContent = '听你跟读…';
  els.practiceStatus.className = 'practice-status';
  els.practiceStatus.textContent = '现在说出来。';

  let settled = false;
  const finish = (ok, message) => {
    if (settled) return;
    settled = true;
    state.listeningForPractice = false;
    els.repeatUpgradeBtn.disabled = false;
    if (ok) {
      markPracticePass('recognized');
    } else {
      els.practiceStatus.className = 'practice-status bad';
      els.practiceStatus.textContent = message || '没听清，再来一遍。';
      els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
    }
  };

  recognition.onresult = (event) => {
    const alternatives = [...(event.results?.[0] || [])].map(item => item.transcript || '');
    const best = alternatives.find(text => isPracticePass(text, target)) || alternatives[0] || '';
    finish(isPracticePass(best, target), best ? `听到：“${best}”。再贴近一点。` : '没听清，再来一遍。');
  };
  recognition.onerror = () => finish(false, '识别失败。放慢一点，再来一遍。');
  recognition.onend = () => {
    if (!settled) finish(false, '没听到声音，再来一遍。');
  };

  try {
    recognition.start();
    setTimeout(() => {
      try { recognition.stop(); } catch (_) {}
    }, 4800);
  } catch (_) {
    finish(false, '识别启动失败。再点一次跟读。');
  }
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
    showStage('setup');
    const config = await api('/api/config');
    state.config = config;
    renderKeyStatus();
    if (isAccessLocked()) {
      els.primeMicBtn.disabled = true;
      els.primeMicBtn.innerHTML = '<span>输入口令</span><small>受邀用户可用。</small>';
      renderDrawModes(config.units || []);
      renderTaskSelect([]);
      loadPrefs();
      showAuthGate();
      return;
    }

    hideAuthGate();
    els.primeMicBtn.disabled = false;
    els.primeMicBtn.innerHTML = '<span>抽取生存场景</span><small>点下去，就开始。</small>';
    const tasksData = await api('/api/tasks');
    state.tasks = tasksData.tasks || [];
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
els.settingsBtn?.addEventListener('click', openSettings);
els.closeSettingsBtn?.addEventListener('click', closeSettings);
els.authForm?.addEventListener('submit', submitAccessCode);
els.settingsPanel?.addEventListener('click', (event) => {
  if (event.target === els.settingsPanel) closeSettings();
});
els.primeMicBtn.addEventListener('click', startEntryFlow);
els.startRoundBtn.addEventListener('click', startRound);
els.revealMissionBtn.addEventListener('click', revealMissionAndStart);
els.stopBtn.addEventListener('click', stopRecording);
els.retryBtn.addEventListener('click', runCountdownThenRecord);
els.evaluateBtn.addEventListener('click', evaluateAudio);
els.playUpgradeBtn.addEventListener('click', playUpgradePronunciation);
els.repeatUpgradeBtn.addEventListener('click', repeatUpgradeOnce);
els.nextRoundBtn.addEventListener('click', () => {
  if (state.practiceCount < 3) return showToast('先完成 3 次跟读。');
  startRound();
});

window.addEventListener('beforeunload', () => {
  clearTimers();
  if (state.recorder?.stream) state.recorder.stream.getTracks().forEach(t => t.stop());
});

init();
