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
  consecutiveFailCount: 0,
  upgradeText: '',
  fullSentence: '',
  npcLineForPractice: '',
  listeningForPractice: false,
  lastPracticeSpoken: '',
  jdTasks: null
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
  sceneTaskBadge: $('sceneTaskBadge'),
  sceneMission: $('sceneMission'),
  missionMini: $('missionMini'),
  missionCard: $('missionCard'),
  countdownOverlay: $('countdownOverlay'),
  countdownNumber: $('countdownNumber'),
  countdownCaption: $('countdownCaption'),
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
  shareCardBtn: $('shareCardBtn'),
  shareCardPanel: $('shareCardPanel'),
  shareCardCanvas: $('shareCardCanvas'),
  shareCardDownload: $('shareCardDownload'),
  shareCardNative: $('shareCardNative'),
  shareCardClose: $('shareCardClose'),
  jdSniperPanel: $('jdSniperPanel'),
  jdSniperBtn: $('jdSniperBtn'),
  jdTextInput: $('jdTextInput'),
  resumeTextInput: $('resumeTextInput'),
  jdGenerateBtn: $('jdGenerateBtn'),
  jdResultText: $('jdResultText'),
  jdCloseBtn: $('jdCloseBtn'),
  toast: $('toast'),
  loading: $('loading'),
  loadingText: $('loadingText'),
  authGate: $('authGate'),
  authForm: $('authForm'),
  accessCodeInput: $('accessCodeInput'),
  authSubmitBtn: $('authSubmitBtn'),
  authStatus: $('authStatus')
};

// QR card bypass: verify signed share token, not a static string
(function checkShareToken() {
  const q = new URLSearchParams(window.location.search);
  const st = q.get('st');
  if (st && st.startsWith('v2.')) sessionStorage.setItem('vt_share_token', st);
})();

function showToast(message, ms = 2800) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.add('hidden'), ms);
}

function setLoading(on, text = '处理中...') {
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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65000);
  try {
    const res = await fetch(path, { ...options, headers, credentials: 'same-origin', signal: controller.signal });
    clearTimeout(timer);
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && json.accessRequired) showAuthGate(json.error || '请先输入访问口令。');
    if (!res.ok) throw new Error(json.error || json.message || `HTTP ${res.status}`);
    return json;
  } catch (error) {
    clearTimeout(timer);
    if (error.name === 'AbortError') throw new Error('请求超时。服务器处理太久,请缩短录音后重试。');
    throw error;
  }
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
  const shareToken = sessionStorage.getItem('vt_share_token') || '';

  try {
    els.authSubmitBtn.disabled = true;

    if (shareToken) {
      if (els.authStatus) els.authStatus.textContent = '验证分享链接...';
      await api('/api/auth', { method: 'POST', body: JSON.stringify({ shareToken }) });
      sessionStorage.removeItem('vt_share_token');
      hideAuthGate();
      showToast('已通过分享卡片解锁,开始训练。');
      await init();
      return;
    }

    const code = els.accessCodeInput?.value.trim() || '';
    if (!code) {
      if (els.authStatus) els.authStatus.textContent = '请输入访问口令。';
      els.authSubmitBtn.disabled = false;
      return;
    }
    await api('/api/auth', { method: 'POST', body: JSON.stringify({ code }) });
    hideAuthGate();
    showToast('已解锁,开始训练。');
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
    els.keyStatus.textContent = '未配置 AI:本地回退';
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
  const chunks = ['<option value="">选择一个具体任务...</option>'];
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
  els.taskSelectLabel.textContent = isTaskMode ? '任务列表(本轮将使用你选择的任务)' : '任务列表(选择"指定任务"时使用)';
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
    .replace(/你正在和一个真实的人处理一件小事:?/g, '')
    .replace(/重点不是完美.*$/g, '')
    .split(/[,。;;,.、\n]/)
    .map(s => s.trim())
    .filter(Boolean);
  const tags = [];
  const push = (text) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean && !tags.includes(clean)) tags.push(clean);
  };
  push(raw[0]);
  // task title moved to sceneTaskBadge, not in tags
  push(raw.find(s => /压力|尴尬|等|高峰|赶|几秒|快速|友好/.test(s)) || raw[1]);
  return tags.filter(Boolean).slice(0, 2);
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
  els.sceneSetup.textContent = tags.join('|') || scene.setup || '真实场景';
  // ensure setup card is visible for new scene
  const setupCard = els.sceneSetup.closest('.mission-card');
  if (setupCard) setupCard.classList.remove('hidden');
  const taskTitle = scene?.taskTitle || state.currentTask?.title || '';
  if (els.sceneTaskBadge) els.sceneTaskBadge.textContent = taskTitle ? `🎯 ${taskTitle}` : '';
  els.sceneMission.textContent = scene.mission;
  els.missionMini.textContent = scene.mission || '';
  els.npcLineText.textContent = scene.npcLine || '';
  els.npcLineBlock.classList.add('hidden');
  els.sceneModel.textContent = scene.generatedBy ? `by ${scene.generatedBy}` : '';
  els.pocketPhrases.innerHTML = '';
  els.missionCard?.classList.add('hidden');
  els.pocketPhrases.classList.add('hidden');
  els.countdownOverlay?.classList.add('hidden');
  els.revealMissionBtn.classList.remove('hidden');
  els.revealMissionBtn.disabled = false;
  els.revealMissionBtn.textContent = '开始任务';
}

async function primeMic() {
  try {
    setLoading(true, '请求麦克风权限...');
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
    els.micHint.textContent = '准备好了。点击"开始本轮"后先生成场景设定;再点"开始任务"揭晓任务、倒计时 3 秒并自动录音。';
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
    setLoading(true, '生成真实微场景...');
    savePrefs();

    // JD sniper: use generated scenes if available
    let data;
    if (state.jdTasks && state.jdTasks.length) {
      const jdScene = state.jdTasks.shift();
      state.currentTask = jdScene.task;
      state.currentScene = jdScene.scene;
      data = { task: jdScene.task, scene: jdScene.scene };
      if (!state.jdTasks.length) state.jdTasks = null;
      if (state.currentTask?.id) localStorage.setItem(lastTaskKey(), state.currentTask.id);
    } else {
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
      data = await api('/api/scene', { method: 'POST', body: JSON.stringify(body) });
      state.currentTask = data.task;
      state.currentScene = data.scene;
    }
    if (data.task?.id) localStorage.setItem(lastTaskKey(), data.task.id);
    if (data.warning) showToast(data.warning, 4200);
    let setupAudio = null;
    try {
      setLoading(true, '生成场景设定朗读...');
      setupAudio = await fetchSceneTts(buildSceneSetupTtsText(data.scene));
    } catch (ttsError) {
      showToast(`场景设定朗读失败,先展示文字:${ttsError.message}`, 4200);
    }
    renderScene(data.scene);
    setLoading(false);
    if (setupAudio) playPreparedTts(setupAudio, { failMessage: '场景设定朗读播放失败。' });
    showToast(setupAudio ? '先听场景设定;准备好后点击"开始任务"。' : '先看场景设定;准备好后点击"开始任务"。', 3200);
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
  els.revealMissionBtn.textContent = '准备对话...';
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
  els.countdownOverlay?.classList.add('hidden');
  clearSceneTts();
  if (state.audioBlob && els.audioPlayback.src) URL.revokeObjectURL(els.audioPlayback.src);
  state.audioBlob = null;
  state.practiceCount = 0;
  state.upgradeText = '';
  state.fullSentence = '';
  state.npcLineForPractice = '';
  state.listeningForPractice = false;
  if (els.nextRoundBtn) {
    els.nextRoundBtn.disabled = true;
    els.nextRoundBtn.textContent = '完成跟读后解锁下一轮';
  }
  if (els.practiceStatus) {
    els.practiceStatus.textContent = '跟读通过 3 次后,开启下一轮。';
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
  return setup ? `场景设定:${setup}` : '';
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
      mission ? `你的十秒任务:${mission}` : '',
      phrases ? `安全岛语块:${phrases}` : ''
    ].filter(Boolean).join('。');
  }
  return [
    setup ? `场景设定:${setup}` : '',
    mission ? `你的十秒任务:${mission}` : '',
    phrases ? `安全岛语块:${phrases}` : ''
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
  let played = false;
  audio.onended = () => {
    played = true;
    if (state.sceneTtsAudio === audio) clearSceneTts();
  };
  audio.onerror = () => {
    // only report if we haven't already played successfully
    if (!played && failMessage) showToast(failMessage, 3200);
    if (state.sceneTtsAudio === audio) clearSceneTts();
  };
  audio.play().catch(() => {
    if (!played && failMessage) showToast(failMessage, 3200);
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
  els.missionCard?.classList.remove('hidden');
  els.pocketPhrases.classList.add('hidden');
  els.revealMissionBtn.textContent = '任务已开始';
  els.revealMissionBtn.disabled = true;
}

async function playNpcLineThenRevealMission(scene) {
  clearSceneTts();
  try {
    setLoading(true, '生成对方上一句话朗读...');
    const npcLine = buildNpcLineTtsText(scene);
    if (!npcLine) throw new Error('本轮场景缺少 NPC 上一句话。');
    const audioBlob = await fetchSceneTts(npcLine);
    setLoading(false);

    els.npcLineText.textContent = npcLine;
    els.npcLineBlock.classList.remove('hidden');
    // hide setup card so NPC line is at top of visible area
    const setupCard = els.sceneSetup.closest('.mission-card');
    if (setupCard) setupCard.classList.add('hidden');
    els.npcLineBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
    state.sceneTtsUrl = URL.createObjectURL(audioBlob);
    state.sceneTtsAudio = new Audio(state.sceneTtsUrl);
    els.revealMissionBtn.textContent = '对方正在说话...';
    const played = await waitForAudioEnded(state.sceneTtsAudio);
    clearSceneTts();
    if (!played) {
      showToast('对方上一句话播放失败,直接揭晓任务。', 3200);
      await new Promise(resolve => setTimeout(resolve, 600));
    }
  } catch (error) {
    setLoading(false);
    showToast(`对方上一句话朗读失败,直接揭晓任务:${error.message}`, 4200);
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
  els.timerCaption.textContent = '正在生成题目朗读,听完后再开始 3 秒倒计时。';

  try {
    setLoading(true, '生成题目朗读...');
    clearSceneTts();
    const audioBlob = await fetchSceneTts(buildSceneTtsText(scene, textScope));
    setLoading(false);
    state.sceneTtsUrl = URL.createObjectURL(audioBlob);
    state.sceneTtsAudio = new Audio(state.sceneTtsUrl);
    els.timerCaption.textContent = '正在朗读题目:听完马上进入 3 秒准备。';
    const played = await waitForAudioEnded(state.sceneTtsAudio);
    clearSceneTts();
    if (!played) {
      showToast('题目朗读播放失败,直接进入倒计时。', 3200);
      await new Promise(resolve => setTimeout(resolve, 600));
    }
  } catch (error) {
    setLoading(false);
    showToast(`题目朗读失败,直接进入倒计时:${error.message}`, 4200);
    await new Promise(resolve => setTimeout(resolve, 800));
  }

  await runCountdownThenRecord();
}

async function runCountdownThenRecord() {
  // stay on scene panel for countdown
  els.countdownOverlay?.classList.remove('hidden');
  els.countdownCaption.textContent = '准备中。';

  let left = 3;
  els.countdownNumber.textContent = String(left);
  await beep(540, 0.06);
  state.countdownTimer = setInterval(async () => {
    left -= 1;
    els.countdownNumber.textContent = String(Math.max(left, 0));
    if (left > 0) await beep(540, 0.04);
    if (left <= 0) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
      els.countdownOverlay?.classList.add('hidden');
      els.countdownCaption.textContent = '准备中。';
      showStage('recorder');
      await startRecording();
    }
  }, 1000);
}

async function startRecording() {
  try {
    await state.recorder.start();
    state.recordingStartedAt = Date.now();
    els.stopBtn.classList.remove('hidden');
    els.retryBtn.classList.add('hidden');
    els.timerCaption.textContent = '正在录音:别追求完美,先让对方听懂。';
    setTimerProgress(0, 'REC');
    await beep(880, 0.08);
    state.recordTimer = setInterval(() => {
      const elapsed = (Date.now() - state.recordingStartedAt) / 1000;
      const remain = Math.max(0, 10 - elapsed);
      setTimerProgress((elapsed / 10) * 100, remain.toFixed(1));
      if (elapsed >= 10) stopRecording();
    }, 80);
  } catch (error) {
    showToast(`录音启动失败:${error.message}`, 4200);
    els.retryBtn.classList.add('hidden');
  }
}

async function stopRecording() {
  if (!state.recorder?.recording) return;
  clearInterval(state.recordTimer);
  state.recordTimer = null;
  const { blob, mime, rms } = await state.recorder.stop();
  state.audioBlob = blob;
  state.audioMime = mime;
  els.stopBtn.classList.add('hidden');
  els.retryBtn.classList.add('hidden');

  // silence detection: RMS < 0.005 means essentially no speech
  if (rms < 0.005) {
    els.timerCaption.textContent = '没检测到声音。请对着麦克风说英语,再试一次。';
    setTimerProgress(100, '🔇');
    els.retryBtn.classList.remove('hidden');
    showToast('录音为空,请开口说英语后点重录。', 3600);
    return;
  }

  els.timerCaption.textContent = '录音完成。正在自动提交给 AI 反馈...';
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
    setLoading(true, 'AI 正在听你的录音...');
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
  state.fullSentence = (e.oneUpgrade?.fullSentence || '').trim();
  state.npcLineForPractice = state.currentScene?.npcLine || '';
  els.upgradeReplacement.textContent = state.upgradeText || 'Say it shorter.';
  els.upgradeDrill.textContent = e.oneUpgrade?.drill || '';
  els.upgradeOriginal.textContent = e.oneUpgrade?.original ? `针对:${e.oneUpgrade.original}` : '';
  els.habitWhisper.textContent = e.habitWhisper || '';
  resetUpgradePractice();
}

function resetUpgradePractice() {
  state.practiceCount = 0;
  state.consecutiveFailCount = 0;
  state.listeningForPractice = false;
  state.lastPracticeSpoken = '';
  els.nextRoundBtn.disabled = true;
  els.nextRoundBtn.textContent = '完成跟读后解锁下一轮';
  els.repeatUpgradeBtn.disabled = false;
  els.repeatUpgradeBtn.textContent = '跟读 1/3';
  els.practiceStatus.className = 'practice-status';
  els.practiceStatus.textContent = '跟读通过 3 次后,开启下一轮。';
  if (els.shareCardBtn) els.shareCardBtn.classList.remove('hidden');
}

async function playUpgradePronunciation() {
  const text = state.fullSentence || state.upgradeText || els.upgradeReplacement.textContent.trim();
  if (!text) return showToast('还没有可播放的升级语块。');
  try {
    els.playUpgradeBtn.disabled = true;
    els.playUpgradeBtn.textContent = '生成发音...';
    const audioBlob = await fetchSceneTts(text);
    els.playUpgradeBtn.textContent = '正在播放...';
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
    showToast(`标准发音生成失败:${error.message}`, 3600);
  }
}

function normalizeSpeechText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function isPracticePass(spoken, target) {
  const s = normalizeSpeechText(spoken);
  const t = normalizeSpeechText(target);
  if (!s || !t) return false;

  // 通道 1:子串包含(最快放行)
  if (s.includes(t) || t.includes(s)) return true;

  // 通道 2:关键词命中率 >= 70% 且至少 2 个关键词
  const targetWords = t.split(' ').filter(w => w.length > 1);
  if (targetWords.length > 0) {
    const spokenSet = new Set(s.split(' '));
    const hit = targetWords.filter(w => spokenSet.has(w)).length;
    if (hit >= 2 && hit / targetWords.length >= 0.7) return true;
  }

  // 通道 3:编辑距离容错(短短语 <= 3 词)
  if (targetWords.length <= 3 && targetWords.length > 0) {
    const dist = levenshteinDistance(s, t);
    if (dist <= Math.ceil(t.length * 0.35)) return true;
  }

  return false;
}

function showPracticeFeedback(spoken, target) {
  const s = normalizeSpeechText(spoken);
  const t = normalizeSpeechText(target);
  if (!s) {
    els.practiceStatus.textContent = '没听到声音,请确认麦克风权限已开启,再大声说一遍。';
    return;
  }
  const targetWords = t.split(' ').filter(w => w.length > 1);
  const spokenSet = new Set(s.split(' '));
  const hit = targetWords.filter(w => spokenSet.has(w));
  const pct = targetWords.length ? Math.round(hit.length / targetWords.length * 100) : 0;
  els.practiceStatus.textContent =
    `听到你说:「${s.slice(0, 60)}」。命中了 ${hit.length}/${targetWords.length} 词(${pct}%)。再贴近「${t.slice(0, 50)}」。`;
}

function markPracticePass(source = 'recognized') {
  state.consecutiveFailCount = 0;
  state.practiceCount = Math.min(3, state.practiceCount + 1);
  els.practiceStatus.className = 'practice-status';
  els.practiceStatus.textContent = source === 'fallback'
    ? `已完成 ${state.practiceCount}/3。当前浏览器不支持英文识别,按跟读完成计入。`
    : `通过 ${state.practiceCount}/3。`;
  if (state.practiceCount >= 3) {
    els.repeatUpgradeBtn.textContent = '已完成 3/3';
    els.repeatUpgradeBtn.disabled = true;
    els.nextRoundBtn.disabled = false;
    els.nextRoundBtn.textContent = '下一轮';
    els.practiceStatus.textContent = '3/3 ✓ 下一轮已解锁。';
  } else {
    els.repeatUpgradeBtn.textContent = `跟读 ${state.practiceCount + 1}/3`;
  }
}

function markPracticeFail(spoken, target) {
  state.consecutiveFailCount += 1;
  els.practiceStatus.className = 'practice-status bad';

  if (state.consecutiveFailCount >= 3) {
    state.consecutiveFailCount = 0;
    state.practiceCount = Math.min(3, state.practiceCount + 1);
    els.practiceStatus.className = 'practice-status warn';
    els.practiceStatus.textContent =
      `连续 3 次识别不通过,可能浏览器语音识别有误差。已为你计入一次(${state.practiceCount}/3)。`;
    if (state.practiceCount >= 3) {
      els.repeatUpgradeBtn.textContent = '已完成 3/3';
      els.repeatUpgradeBtn.disabled = true;
      els.nextRoundBtn.disabled = false;
      els.nextRoundBtn.textContent = '下一轮';
    } else {
      els.repeatUpgradeBtn.textContent = `跟读 ${state.practiceCount + 1}/3`;
    }
    return;
  }

  if (state.lastPracticeSpoken) {
    showPracticeFeedback(state.lastPracticeSpoken, target);
  } else {
    els.practiceStatus.textContent = '没听清,放慢一点,再来一遍。';
  }
  els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
}

async function detectVoiceActivity(timeoutMs = 2800) {
  if (!state.recorder?.audioContext) return false;
  const ctx = state.recorder.audioContext;
  if (ctx.state === 'suspended') await ctx.resume();

  // create a temporary analyser on the existing stream
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.4;
  const source = ctx.createMediaStreamSource(state.recorder.stream);
  source.connect(analyser);

  const buffer = new Uint8Array(analyser.frequencyBinCount);
  const start = Date.now();
  let maxEnergy = 0;

  return new Promise(resolve => {
    const check = () => {
      analyser.getByteTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i++) {
        const v = (buffer[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buffer.length);
      if (rms > maxEnergy) maxEnergy = rms;

      if (Date.now() - start >= timeoutMs) {
        source.disconnect();
        resolve(maxEnergy > 0.03);
      } else {
        requestAnimationFrame(check);
      }
    };
    check();
  });
}

async function repeatUpgradeOnce() {
  if (state.listeningForPractice || state.practiceCount >= 3) return;
  const target = state.fullSentence || state.upgradeText || els.upgradeReplacement.textContent.trim();
  if (!target) return showToast('还没有可跟读的升级语块。');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  // If SpeechRecognition unavailable, use mic energy detection as fallback
  if (!SpeechRecognition) {
    state.listeningForPractice = true;
    els.repeatUpgradeBtn.disabled = true;
    els.repeatUpgradeBtn.textContent = '听你跟读...';
    els.practiceStatus.className = 'practice-status';
    els.practiceStatus.textContent = '现在大声说出来。';

    const spoken = await detectVoiceActivity(2800);
    state.listeningForPractice = false;
    els.repeatUpgradeBtn.disabled = false;

    if (spoken) {
      markPracticePass('voice');
      els.practiceStatus.textContent = `通过 ${Math.min(state.practiceCount, 3)}/3。(语音识别不可用,检测到声音即通过)`;
    } else {
      els.practiceStatus.className = 'practice-status bad';
      els.practiceStatus.textContent = '没听到声音,请大声跟读后再试。';
      els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
    }
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;
  recognition.continuous = false;
  state.listeningForPractice = true;
  els.repeatUpgradeBtn.disabled = true;
  els.repeatUpgradeBtn.textContent = '听你跟读...';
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
      els.practiceStatus.textContent = message || '没听清,再来一遍。';
      els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
    }
  };

  recognition.onresult = (event) => {
    const alternatives = [...(event.results?.[0] || [])].map(item => item.transcript || '');
    const best = alternatives.find(text => isPracticePass(text, target)) || alternatives[0] || '';
    state.lastPracticeSpoken = best;
    const passed = isPracticePass(best, target);
    if (passed) {
      finish(true);
    } else {
      if (!settled) {
        settled = true;
        state.listeningForPractice = false;
        els.repeatUpgradeBtn.disabled = false;
        markPracticeFail(best, target);
      }
    }
  };
  recognition.onerror = () => {
    state.lastPracticeSpoken = '';
    if (!settled) {
      settled = true;
      state.listeningForPractice = false;
      els.repeatUpgradeBtn.disabled = false;
      els.practiceStatus.className = 'practice-status bad';
      els.practiceStatus.textContent = '识别失败。放慢一点,再来一遍。';
      els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
    }
  };
  recognition.onend = () => {
    state.lastPracticeSpoken = state.lastPracticeSpoken || '';
    if (!settled) {
      settled = true;
      state.listeningForPractice = false;
      els.repeatUpgradeBtn.disabled = false;
      const hasResult = state.lastPracticeSpoken.length > 0;
      state.lastPracticeSpoken = '';
      if (!hasResult) {
        els.practiceStatus.className = 'practice-status bad';
        els.practiceStatus.textContent = '没听到声音,再来一遍。';
        els.repeatUpgradeBtn.textContent = `重试 ${state.practiceCount + 1}/3`;
      }
    }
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
    const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / (samples.length || 1));
    return { blob: new Blob([wav], { type: this.mime }), mime: this.mime, rms, samples };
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
      // QR card visitors: auto-submit signed share token
      if (sessionStorage.getItem('vt_share_token')) {
        showAuthGate('验证分享链接...');
        submitAccessCode();
      } else {
        showAuthGate();
      }
      return;
    }

    hideAuthGate();
    els.primeMicBtn.disabled = false;
    els.primeMicBtn.innerHTML = '<span>抽取生存场景</span><small>点下去,就开始。</small>';
    const tasksData = await api('/api/tasks');
    state.tasks = tasksData.tasks || [];
    renderDrawModes(config.units || tasksData.units || []);
    renderTaskSelect(state.tasks);
    loadPrefs();
  } catch (error) {
    els.keyStatus.textContent = '配置检查失败';
    els.keyStatus.className = 'status-pill warn';
    showToast(`初始化失败:${error.message}`, 5000);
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

// --- share card ---

// canvas roundRect polyfill for older Safari/WebView
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
    this.beginPath();
    this.moveTo(x + r.tl, y);
    this.lineTo(x + w - r.tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    this.lineTo(x + w, y + h - r.br);
    this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    this.lineTo(x + r.bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    this.lineTo(x, y + r.tl);
    this.quadraticCurveTo(x, y, x + r.tl, y);
    this.closePath();
  };
}

async function drawShareCard() {
  const canvas = els.shareCardCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = 800, h = 1100;
  canvas.width = w;
  canvas.height = h;

  // background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0d1524');
  bg.addColorStop(1, '#03040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // accent glow
  const glow = ctx.createRadialGradient(w * 0.3, 80, 40, w * 0.3, 80, 320);
  glow.addColorStop(0, 'rgba(124, 58, 237, 0.28)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 48px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('😅 10秒英语生存报告', 56, 100);

  // tags
  const tags = compactSceneTags(state.currentScene || {});
  let tagX = 56, tagY = 150;
  ctx.font = '850 22px ui-sans-serif, system-ui, sans-serif';
  for (const tag of tags.slice(0, 2)) {
    const tw = ctx.measureText(tag).width + 24;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.beginPath();
    ctx.roundRect(tagX, tagY - 16, tw, 34, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#a8b3c5';
    ctx.fillText(tag, tagX + 12, tagY + 9);
    tagX += tw + 12;
  }

  let curY = 230;

  // NPC line (the other person)
  const npcLine = state.currentScene?.npcLine || '';
  if (npcLine) {
    ctx.fillStyle = '#93c5fd';
    ctx.font = '1000 16px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('AI'.toUpperCase(), 56, curY);
    curY += 10;
    ctx.fillStyle = '#67e8f9';
    ctx.font = '900 28px ui-sans-serif, system-ui, sans-serif';
    curY = wrapText(ctx, `"${npcLine}"`, 56, curY + 28, w - 112, 38);
    curY += 20;
  }

  // "我的丢人语录"
  const transcript = els.transcriptText?.textContent || '(无声)';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '1000 16px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('我的丢人语录'.toUpperCase(), 56, curY);
  curY += 10;
  ctx.fillStyle = '#f87171';
  ctx.font = '900 26px ui-sans-serif, system-ui, sans-serif';
  curY = wrapText(ctx, `"${transcript}"`, 56, curY + 26, w - 112, 36);
  curY += 16;

  // divider
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(56, curY, w - 112, 2);
  curY += 36;

  // "最痛的领悟" - the ONE Upgrade
  ctx.fillStyle = '#fbbf24';
  ctx.font = '1000 16px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('最痛的领悟'.toUpperCase(), 56, curY);
  curY += 4;
  const upgrade = els.upgradeReplacement?.textContent || 'Say something.';
  ctx.fillStyle = '#7c3aed';
  ctx.font = '1000 48px ui-sans-serif, system-ui, sans-serif';
  curY = wrapText(ctx, `"${upgrade}"`, 56, curY + 48, w - 112, 56);
  curY += 24;

  // score with color
  const score = parseInt(els.scoreText?.textContent, 10) || 0;
  let scoreColor = '#ef4444';
  if (score >= 81) scoreColor = '#22c55e';
  else if (score >= 50) scoreColor = '#f59e0b';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '1000 16px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('得分'.toUpperCase(), 56, curY + 20);
  ctx.fillStyle = scoreColor;
  ctx.font = '1000 90px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${score}/100`, 56, curY + 110);
  curY += 140;

  // footer + QR
  const footerY = Math.max(curY + 30, h - 180);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
  ctx.font = '800 20px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('⚡ 10秒口语生存训练', 56, footerY);
  ctx.fillText('#英语社交死亡现场 #每天都在进步', 56, footerY + 30);

  // QR code with signed share token (24h expiry)
  let shareToken = '';
  try {
    const tokenData = await api('/api/share-token', { method: 'POST', body: JSON.stringify({}) });
    shareToken = tokenData.token || '';
  } catch (_) { /* token fetch failed - QR won't bypass access code, card still renders */ }

  const pageUrl = shareToken
    ? window.location.origin + window.location.pathname + '?st=' + shareToken
    : window.location.origin + window.location.pathname;
  const qrSize = 140;
  try {
    setLoading(true, '生成分享卡片...');
    const qrImg = await loadQrImage(pageUrl, qrSize);
    const qrX = w - qrSize - 56, qrY = h - qrSize - 112;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16);
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    const qrLabel = shareToken ? '扫码免口令开练' : '扫码体验';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = '700 16px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(qrLabel, w - 56, qrY - 16);
    ctx.textAlign = 'left';
  } catch (_) {
    // QR load failed - card still looks fine without it
  }
  setLoading(false);

  els.shareCardPanel.classList.remove('hidden');
}

function loadQrImage(url, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(url)}`;
    setTimeout(() => reject(new Error('QR timeout')), 6000);
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const str = String(text);
  let cy = y;
  let start = 0;

  while (start < str.length) {
    // binary search for the longest substring that fits
    let lo = start + 1, hi = str.length, best = start;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (ctx.measureText(str.slice(start, mid)).width <= maxWidth) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (best === start) best = start + 1; // at least one character
    ctx.fillText(str.slice(start, best), x, cy);
    cy += lineHeight;
    start = best;
    // skip leading whitespace on next line
    while (start < str.length && str[start] === ' ') start++;
  }
  return cy;
}

function downloadShareCard() {
  const canvas = els.shareCardCanvas;
  if (!canvas) return;
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '10秒英语生存报告.png';
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
  showToast('已保存到相册！分享到小红书/朋友圈，让朋友看看。');
}

async function nativeShareCard() {
  const canvas = els.shareCardCanvas;
  if (!canvas) return;
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], '10秒英语生存报告.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: '我的10秒英语生存报告',
        text: '测测你的英语口语在10秒内能拿到多少分？',
        files: [file]
      });
    } else {
      await navigator.share({
        title: '我的10秒英语生存报告',
        text: '测测你的英语口语在10秒内能拿到多少分？',
        url: window.location.origin + window.location.pathname
      });
    }
  } catch (err) {
    if (err?.name !== 'AbortError') showToast('分享失败，请尝试保存到相册后手动分享。');
  }
}

function closeShareCard() {
  els.shareCardPanel?.classList.add('hidden');
}

if (els.shareCardBtn) els.shareCardBtn.addEventListener('click', drawShareCard);
if (els.shareCardDownload) els.shareCardDownload.addEventListener('click', downloadShareCard);
if (els.shareCardNative) {
  if (navigator.share) {
    els.shareCardNative.addEventListener('click', nativeShareCard);
  } else {
    els.shareCardNative.classList.add('hidden');
  }
}
if (els.shareCardClose) els.shareCardClose.addEventListener('click', closeShareCard);

// --- JD sniper ---

function openJdSniper() {
  els.jdSniperPanel?.classList.remove('hidden');
  if (els.jdTextInput) els.jdTextInput.value = '';
  if (els.resumeTextInput) els.resumeTextInput.value = '';
  if (els.jdResultText) els.jdResultText.textContent = '';
  closeSettings();
}

function closeJdSniper() {
  els.jdSniperPanel?.classList.add('hidden');
}

async function generateJdScenes() {
  const jdText = els.jdTextInput?.value.trim() || '';
  if (!jdText || jdText.length < 30) return showToast('请贴入完整的 JD(至少 30 个字符)。');
  const resumeText = els.resumeTextInput?.value.trim() || '';
  try {
    els.jdGenerateBtn.disabled = true;
    els.jdGenerateBtn.textContent = 'AI 分析中...';
    const data = await api('/api/jd-sniper', {
      method: 'POST',
      body: JSON.stringify({ jdText, resumeText })
    });
    state.jdTasks = data.scenes || [];
    const requirements = data.requirements || [];
    if (els.jdResultText) {
      els.jdResultText.textContent = requirements.length
        ? `已生成 ${requirements.length} 个靶向场景:\n${requirements.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n\n关闭后点击「抽取生存场景」即可开始训练。`
        : `已生成 ${data.scenes?.length || 0} 个靶向场景。关闭后点击「抽取生存场景」即可开始训练。`;
    }
    showToast(`已生成 ${requirements.length || data.scenes?.length || 0} 个压力面试场景。`);
  } catch (error) {
    showToast(`JD 场景生成失败:${error.message}`, 4200);
  } finally {
    els.jdGenerateBtn.disabled = false;
    els.jdGenerateBtn.textContent = '生成靶向场景';
  }
}

if (els.jdSniperBtn) els.jdSniperBtn.addEventListener('click', openJdSniper);
if (els.jdCloseBtn) els.jdCloseBtn.addEventListener('click', closeJdSniper);
if (els.jdGenerateBtn) els.jdGenerateBtn.addEventListener('click', generateJdScenes);
if (els.jdSniperPanel) {
  els.jdSniperPanel.addEventListener('click', (event) => {
    if (event.target === els.jdSniperPanel) closeJdSniper();
  });
}

window.addEventListener('beforeunload', () => {
  clearTimers();
  if (state.recorder?.stream) state.recorder.stream.getTracks().forEach(t => t.stop());
});

init();
