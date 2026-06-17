'use strict';

// ── State ────────────────────────────────────────────────────────────────────

const state = {
  mode: 'pomodoro',
  durations: { pomodoro: 25, shortBreak: 5, longBreak: 15 },
  secondsLeft: 25 * 60,
  totalSeconds: 25 * 60,
  running: false,
  sound: 'bell',
  volume: 0.7,
};

let tickInterval = null;

// ── DOM Refs ─────────────────────────────────────────────────────────────────

const timerDisplay  = document.getElementById('timerDisplay');
const ringProgress  = document.getElementById('ringProgress');
const startPauseBtn = document.getElementById('startPauseBtn');
const resetBtn      = document.getElementById('resetBtn');
const popoutBtn     = document.getElementById('popoutBtn');
const tabs          = document.querySelectorAll('.tab');
const settingsBtn   = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeBtn      = document.getElementById('closeSettingsBtn');
const saveBtn       = document.getElementById('saveSettingsBtn');
const testSoundBtn  = document.getElementById('testSoundBtn');
const durInputs     = {
  pomodoro:   document.getElementById('durPomodoro'),
  shortBreak: document.getElementById('durShortBreak'),
  longBreak:  document.getElementById('durLongBreak'),
};
const soundPicker   = document.getElementById('soundPicker');
const volumeSlider  = document.getElementById('volumeSlider');
const volumeLabel   = document.getElementById('volumeLabel');
const pipVideo      = document.getElementById('pipVideo');

// Ring circumference: 2π × 88 ≈ 552.92
const CIRCUMFERENCE = 2 * Math.PI * 88;

// ── Rendering ─────────────────────────────────────────────────────────────────

function formatTime(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function render() {
  timerDisplay.textContent = formatTime(state.secondsLeft);
  document.title = `${formatTime(state.secondsLeft)} — Pomodoro`;

  const progress = state.secondsLeft / state.totalSeconds;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  startPauseBtn.textContent = state.running ? 'Pause' : 'Start';
  pipCanvasDraw();
}

// ── Timer Logic ───────────────────────────────────────────────────────────────

function setMode(mode) {
  state.mode = mode;
  state.secondsLeft = state.durations[mode] * 60;
  state.totalSeconds = state.secondsLeft;
  state.running = false;
  clearInterval(tickInterval);

  tabs.forEach(t => {
    const isActive = t.dataset.mode === mode;
    t.classList.toggle('active', isActive);
    t.setAttribute('aria-selected', isActive);
  });

  render();
}

function tick() {
  if (state.secondsLeft <= 0) {
    state.running = false;
    clearInterval(tickInterval);
    playAlarm();
    render();
    return;
  }
  state.secondsLeft--;
  render();
}

function startPause() {
  if (state.running) {
    state.running = false;
    clearInterval(tickInterval);
  } else {
    state.running = true;
    tickInterval = setInterval(tick, 1000);
  }
  render();
}

function reset() {
  state.running = false;
  clearInterval(tickInterval);
  state.secondsLeft = state.durations[state.mode] * 60;
  state.totalSeconds = state.secondsLeft;
  render();
}

// ── Sound Synthesis ───────────────────────────────────────────────────────────

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playBell(volume) {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  [880, 1108, 1318].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume * (0.6 - i * 0.15), now + i * 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.05);
    osc.stop(now + 3);
  });
}

function playBeep(volume) {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 440;
    gain.gain.setValueAtTime(volume * 0.4, now + i * 0.25);
    gain.gain.setValueAtTime(0, now + i * 0.25 + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.25);
    osc.stop(now + i * 0.25 + 0.15);
  }
}

function playChime(volume) {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  [523, 659, 784, 1047].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now + i * 0.18);
    gain.gain.linearRampToValueAtTime(volume * 0.5, now + i * 0.18 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 2.0);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.18);
    osc.stop(now + i * 0.18 + 2.5);
  });
}

function playAlarm() {
  if (state.sound === 'silent') return;
  const vol = state.volume;
  if (state.sound === 'bell')  playBell(vol);
  if (state.sound === 'beep')  playBeep(vol);
  if (state.sound === 'chime') playChime(vol);
}

// ── Settings Modal ────────────────────────────────────────────────────────────

function openSettings() {
  durInputs.pomodoro.value   = state.durations.pomodoro;
  durInputs.shortBreak.value = state.durations.shortBreak;
  durInputs.longBreak.value  = state.durations.longBreak;
  soundPicker.value          = state.sound;
  volumeSlider.value         = Math.round(state.volume * 100);
  volumeLabel.textContent    = `${Math.round(state.volume * 100)}%`;
  settingsModal.hidden = false;
  settingsModal.querySelector('input, select, button:not(#closeSettingsBtn)').focus();
}

function closeSettings() {
  settingsModal.hidden = true;
}

function saveSettings() {
  const newDurations = {
    pomodoro:   Math.max(1, parseInt(durInputs.pomodoro.value, 10) || 25),
    shortBreak: Math.max(1, parseInt(durInputs.shortBreak.value, 10) || 5),
    longBreak:  Math.max(1, parseInt(durInputs.longBreak.value, 10) || 15),
  };
  const durationChanged = newDurations[state.mode] !== state.durations[state.mode];
  state.durations = newDurations;
  state.sound  = soundPicker.value;
  state.volume = parseInt(volumeSlider.value, 10) / 100;

  if (durationChanged) {
    state.running = false;
    clearInterval(tickInterval);
    state.secondsLeft = state.durations[state.mode] * 60;
    state.totalSeconds = state.secondsLeft;
  }

  closeSettings();
  render();
}

// ── Picture-in-Picture ────────────────────────────────────────────────────────

let pipCanvas = null;
let pipCtx = null;
let pipStream = null;
let pipActive = false;

function buildPipCanvas() {
  if (pipCanvas) return;
  pipCanvas = document.createElement('canvas');
  pipCanvas.width = 320;
  pipCanvas.height = 180;
  pipCtx = pipCanvas.getContext('2d');
}

const MODE_LABELS = {
  pomodoro:   'Pomodoro',
  shortBreak: 'Short Break',
  longBreak:  'Long Break',
};

function pipCanvasDraw() {
  if (!pipCtx) return;
  const w = pipCanvas.width;
  const h = pipCanvas.height;

  // Background gradient
  const grad = pipCtx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1a1a2e');
  grad.addColorStop(1, '#16213e');
  pipCtx.fillStyle = grad;
  pipCtx.fillRect(0, 0, w, h);

  // Mode label
  pipCtx.fillStyle = 'rgba(233,69,96,0.9)';
  pipCtx.font = '600 15px -apple-system, BlinkMacSystemFont, sans-serif';
  pipCtx.textAlign = 'center';
  pipCtx.textBaseline = 'middle';
  pipCtx.fillText(MODE_LABELS[state.mode], w / 2, h / 2 - 32);

  // Timer
  pipCtx.fillStyle = '#eaeaea';
  pipCtx.font = `700 64px -apple-system, BlinkMacSystemFont, "SF Mono", monospace`;
  pipCtx.fillText(formatTime(state.secondsLeft), w / 2, h / 2 + 20);

  // Running indicator dot
  if (state.running) {
    pipCtx.beginPath();
    pipCtx.arc(w / 2, h / 2 + 60, 4, 0, Math.PI * 2);
    pipCtx.fillStyle = '#e94560';
    pipCtx.fill();
  }
}

async function togglePopout() {
  if (pipActive) {
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
    }
    return;
  }

  try {
    buildPipCanvas();
    pipCanvasDraw();

    pipStream = pipCanvas.captureStream(2); // 2 fps is enough for a clock
    pipVideo.srcObject = pipStream;
    await pipVideo.play();
    await pipVideo.requestPictureInPicture();
  } catch (err) {
    if (err.name === 'NotSupportedError') {
      alert('Picture-in-Picture is not supported in this browser.\nPlease use Chrome or Edge and serve the page over HTTP (not file://).');
    } else {
      console.error('PiP error:', err);
    }
  }
}

pipVideo.addEventListener('enterpictureinpicture', () => {
  pipActive = true;
  popoutBtn.classList.add('active');
  popoutBtn.title = 'Close pop-out';
});

pipVideo.addEventListener('leavepictureinpicture', () => {
  pipActive = false;
  popoutBtn.classList.remove('active');
  popoutBtn.title = 'Pop out timer';
  if (pipStream) {
    pipStream.getTracks().forEach(t => t.stop());
    pipStream = null;
  }
  pipVideo.srcObject = null;
});

// ── Event Listeners ───────────────────────────────────────────────────────────

tabs.forEach(tab => {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
});

startPauseBtn.addEventListener('click', startPause);
resetBtn.addEventListener('click', reset);
popoutBtn.addEventListener('click', togglePopout);
settingsBtn.addEventListener('click', openSettings);
closeBtn.addEventListener('click', closeSettings);
saveBtn.addEventListener('click', saveSettings);
testSoundBtn.addEventListener('click', playAlarm);

volumeSlider.addEventListener('input', () => {
  volumeLabel.textContent = `${volumeSlider.value}%`;
});

// Close modal on overlay click
settingsModal.addEventListener('click', e => {
  if (e.target === settingsModal) closeSettings();
});

// Keyboard: Escape closes modal, Space toggles start/pause
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !settingsModal.hidden) { closeSettings(); return; }
  if (e.key === ' ' && settingsModal.hidden && document.activeElement.tagName !== 'BUTTON') {
    e.preventDefault();
    startPause();
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────

buildPipCanvas();
render();
