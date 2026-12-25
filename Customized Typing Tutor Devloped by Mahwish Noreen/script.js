/**
 * ============================================================
 * Custom Typing Tutor — script.js
 * Author  : Mahwish Noreen & Muhammad Naeem
 * Purpose : Full application logic for the typing tutor
 * ============================================================
 */

'use strict';

/* ============================================================
   1. APPLICATION STATE
   ============================================================ */
const State = {
  // Settings
  darkMode:    false,
  soundOn:     true,
  difficulty:  'beginner',   // 'beginner' | 'intermediate' | 'advanced'
  timedMode:   0,            // 0 = unlimited, else seconds

  // Practice session
  practiceText:    '',       // original text to type
  typedChars:      0,        // total characters typed so far
  correctChars:    0,        // characters typed correctly
  mistakeCount:    0,        // total mistakes
  startTime:       null,     // Date object when timer started
  timerInterval:   null,     // setInterval id for live stats
  countdownInterval: null,   // setInterval id for timed mode countdown
  remainingTime:   0,        // seconds remaining in timed mode
  sessionActive:   false,    // is a practice session in progress?
  sessionComplete: false,    // has the session ended?
  currentIndex:    0,        // character position in the text

  // Difficulty: caps lock warning / allowed backspace
  backspaceAllowed: true,    // advanced mode may disable
};

/* ============================================================
   2. SAMPLE TEXTS
   ============================================================ */
const SAMPLES = {
  general: `The quick brown fox jumps over the lazy dog near the river bank. A gentle breeze swept through the tall oak trees, carrying with it the sweet scent of blooming wildflowers. The children played happily in the meadow while their parents watched from beneath the shade of a large willow tree.`,

  rare: `Sixty zipping zebras zigzagged zealously, vexing whimsical wyverns. Quartz jars kept flawless exquisite jewels boxed neatly. Jazzy foxes quickly viewed the glazed xylophones before jumping. Waxy black quilts provided fuzzy warmth, except for John.`,

  numbers: `In 2024, the global population exceeded 8.1 billion people. The speed of light is approximately 299,792,458 m/s, while the gravitational constant G ≈ 6.674×10⁻¹¹ N·m²/kg². A standard keyboard has 104 keys; professional typists average 70–90 WPM with 98% accuracy.`,

  story: `Once upon a time, in a small village nestled between rolling hills and a sparkling stream, there lived a young girl named Zara who dreamed of becoming a great inventor. Every evening she would sit by her window, sketching blueprints and scribbling equations in her worn leather notebook, determined to change the world one idea at a time.`,
};

/* ============================================================
   3. NAVIGATION
   ============================================================ */
const SCREENS = ['home', 'input', 'practice', 'results', 'reports', 'about'];
const NAV_MAP  = { home: 'nav-home', input: 'nav-practice', practice: 'nav-practice', results: 'nav-practice', reports: 'nav-reports', about: 'nav-about' };

/**
 * Switches the visible screen and updates nav highlighting.
 * @param {string} name - One of the SCREENS values.
 */
function navigateTo(name) {
  // Close mobile menu
  document.getElementById('nav-links').classList.remove('open');

  // Deactivate all screens
  SCREENS.forEach(s => {
    const el = document.getElementById(`screen-${s}`);
    if (el) { el.classList.remove('active'); }
  });

  // Activate target screen
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');

  // Update nav links
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const navEl = document.getElementById(NAV_MAP[name]);
  if (navEl) navEl.classList.add('active');

  // Screen-specific logic
  if (name === 'reports') loadReports();
  if (name === 'practice') {
    // Ensure focus on typing area
    setTimeout(() => {
      const ta = document.getElementById('typing-input');
      if (ta) ta.focus();
    }, 100);
  }

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}

/* ============================================================
   4. DARK MODE & SOUND
   ============================================================ */
function toggleDarkMode() {
  State.darkMode = !State.darkMode;
  document.documentElement.setAttribute('data-theme', State.darkMode ? 'dark' : 'light');
  document.getElementById('dark-mode-toggle').textContent = State.darkMode ? '☀️' : '🌙';
  localStorage.setItem('ctt_darkMode', State.darkMode);
}

function toggleSound() {
  State.soundOn = !State.soundOn;
  document.getElementById('sound-toggle').textContent = State.soundOn ? '🔊' : '🔇';
}

/** Plays a short error beep using Web Audio API. */
function playErrorSound() {
  if (!State.soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.12);
  } catch (_) { /* AudioContext not available */ }
}

/* ============================================================
   5. SETTINGS — DIFFICULTY & TIMED MODE
   ============================================================ */
function setDifficulty(btn) {
  document.querySelectorAll('#difficulty-pills .pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  State.difficulty = btn.dataset.value;

  // In Advanced mode, disable backspace
  State.backspaceAllowed = State.difficulty !== 'advanced';
}

function setTimedMode(btn) {
  document.querySelectorAll('#timed-pills .pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  State.timedMode = parseInt(btn.dataset.value, 10);
}

/* ============================================================
   6. TEXT INPUT SCREEN
   ============================================================ */
function updateTextCounters() {
  const text = document.getElementById('practice-text-input').value;
  const chars = text.length;
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  document.getElementById('char-count').textContent = `${chars.toLocaleString()} character${chars !== 1 ? 's' : ''}`;
  document.getElementById('word-count').textContent  = `${words.toLocaleString()} word${words !== 1 ? 's' : ''}`;

  // Hide error if text entered
  if (chars > 0) document.getElementById('input-error').classList.add('hidden');
}

function clearText() {
  document.getElementById('practice-text-input').value = '';
  updateTextCounters();
  document.getElementById('practice-text-input').focus();
}

function loadSample(key) {
  document.getElementById('practice-text-input').value = SAMPLES[key] || '';
  updateTextCounters();
}

function startPractice() {
  const raw = document.getElementById('practice-text-input').value.trim();
  if (!raw) {
    document.getElementById('input-error').classList.remove('hidden');
    document.getElementById('practice-text-input').focus();
    return;
  }

  State.practiceText   = raw;
  State.typedChars     = 0;
  State.correctChars   = 0;
  State.mistakeCount   = 0;
  State.startTime      = null;
  State.sessionActive  = false;
  State.sessionComplete = false;
  State.currentIndex   = 0;

  clearIntervals();
  buildTextDisplay();
  resetLiveStats();

  // Update status badges
  const modeLabels = { 0: 'Unlimited', 60: '1 Minute', 180: '3 Minutes', 300: '5 Minutes' };
  document.getElementById('practice-mode-badge').textContent      = modeLabels[State.timedMode] || 'Unlimited';
  document.getElementById('practice-difficulty-badge').textContent = capitalise(State.difficulty);

  // Countdown display
  const cdEl = document.getElementById('timer-countdown');
  if (State.timedMode > 0) {
    cdEl.style.display = 'flex';
    document.getElementById('countdown-display').textContent = formatTime(State.timedMode);
  } else {
    cdEl.style.display = 'none';
  }

  navigateTo('practice');

  // Scroll text display to top
  const td = document.getElementById('text-display-card') || document.getElementById('text-display');
  if (td) td.scrollTop = 0;
}

/* ============================================================
   7. TEXT DISPLAY BUILDER
   ============================================================ */
function buildTextDisplay() {
  const container = document.getElementById('text-display');
  container.innerHTML = '';
  for (let i = 0; i < State.practiceText.length; i++) {
    const span = document.createElement('span');
    span.textContent = State.practiceText[i];
    span.classList.add('char', i === 0 ? 'current' : 'untyped');
    span.id = `char-${i}`;
    container.appendChild(span);
  }
  updateProgressBar();
}

/* ============================================================
   8. TYPING INPUT HANDLER
   ============================================================ */
function handleTypingInput() {
  if (State.sessionComplete) return;

  const input = document.getElementById('typing-input');
  const typedValue = input.value;

  // Start timer on first keypress
  if (!State.sessionActive && typedValue.length > 0) {
    State.sessionActive = true;
    State.startTime = Date.now();
    startLiveStatsInterval();
    if (State.timedMode > 0) startCountdown();
  }

  const currentLen  = typedValue.length;
  const originalLen = State.practiceText.length;
  State.typedChars  = currentLen;

  // Restrict extra characters
  if (currentLen > originalLen) {
    input.value = typedValue.slice(0, originalLen);
    return;
  }

  // Evaluate each character
  let correct  = 0;
  let mistakes = 0;

  for (let i = 0; i < originalLen; i++) {
    const span = document.getElementById(`char-${i}`);
    if (i < currentLen) {
      if (typedValue[i] === State.practiceText[i]) {
        span.className = 'char correct';
        correct++;
      } else {
        span.className = 'char incorrect';
        mistakes++;
      }
    } else if (i === currentLen) {
      span.className = 'char current';
    } else {
      span.className = 'char untyped';
    }
  }

  State.correctChars  = correct;
  State.mistakeCount  = mistakes;
  State.currentIndex  = currentLen;

  // Play error sound if last char was wrong
  if (currentLen > 0 && typedValue[currentLen - 1] !== State.practiceText[currentLen - 1]) {
    playErrorSound();
  }

  // Scroll current char into view
  const curSpan = document.getElementById(`char-${currentLen}`);
  if (curSpan) curSpan.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  updateLiveStats();
  updateProgressBar();

  // Check completion
  if (currentLen >= originalLen) {
    finishSession();
  }
}

function handleKeyDown(e) {
  if (State.sessionComplete) { e.preventDefault(); return; }

  // Block backspace in Advanced mode
  if (!State.backspaceAllowed && e.key === 'Backspace') {
    e.preventDefault();
    return;
  }
}

/* ============================================================
   9. TIMER & LIVE STATS
   ============================================================ */
function startLiveStatsInterval() {
  clearIntervals();
  State.timerInterval = setInterval(updateLiveStats, 500);
}

function startCountdown() {
  State.remainingTime = State.timedMode;
  State.countdownInterval = setInterval(() => {
    State.remainingTime--;
    document.getElementById('countdown-display').textContent = formatTime(State.remainingTime);
    if (State.remainingTime <= 0) { finishSession(); }
  }, 1000);
}

function clearIntervals() {
  clearInterval(State.timerInterval);
  clearInterval(State.countdownInterval);
  State.timerInterval    = null;
  State.countdownInterval = null;
}

function updateLiveStats() {
  const elapsed = State.startTime ? (Date.now() - State.startTime) / 1000 : 0;
  const minutes = elapsed / 60;
  const total   = State.typedChars;
  const correct = State.correctChars;

  const wpm = minutes > 0 ? Math.round((correct / 5) / minutes) : 0;
  const cpm = minutes > 0 ? Math.round(correct / minutes) : 0;
  const acc = total > 0 ? Math.min(100, Math.round((correct / total) * 100)) : (State.sessionActive ? 0 : 100);

  document.getElementById('live-time').textContent     = formatTime(Math.floor(elapsed));
  document.getElementById('live-wpm').textContent      = wpm;
  document.getElementById('live-cpm').textContent      = cpm;
  document.getElementById('live-acc').textContent      = `${acc}%`;
  document.getElementById('live-mistakes').textContent = State.mistakeCount;
  document.getElementById('live-correct').textContent  = correct;

  const pct = State.practiceText.length > 0
    ? Math.round((State.currentIndex / State.practiceText.length) * 100)
    : 0;
  document.getElementById('live-progress').textContent = `${pct}%`;
}

function resetLiveStats() {
  ['live-time','live-wpm','live-cpm','live-mistakes','live-correct'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = id === 'live-time' ? '0:00' : '0';
  });
  document.getElementById('live-acc').textContent      = '100%';
  document.getElementById('live-progress').textContent = '0%';
  document.getElementById('typing-input').value        = '';
}

function updateProgressBar() {
  const total   = State.practiceText.length;
  const current = State.currentIndex;
  const pct     = total > 0 ? (current / total) * 100 : 0;
  document.getElementById('progress-fill').style.width = `${pct}%`;
  document.getElementById('progress-label').textContent = `${current} / ${total} chars`;
}

/* ============================================================
   10. SESSION FINISH
   ============================================================ */
function finishSession() {
  if (State.sessionComplete) return;
  State.sessionComplete = true;
  clearIntervals();

  const elapsed = State.startTime ? (Date.now() - State.startTime) / 1000 : 0;
  const minutes = elapsed / 60;
  const total   = State.typedChars;
  const correct = State.correctChars;

  const wpm = minutes > 0 ? Math.round((correct / 5) / minutes) : 0;
  const cpm = minutes > 0 ? Math.round(correct / minutes) : 0;
  const acc = total > 0 ? Math.min(100, Math.round((correct / total) * 100)) : 100;

  const result = {
    wpm, cpm, acc,
    time:        formatTime(Math.floor(elapsed)),
    timeSec:     Math.floor(elapsed),
    correct,
    mistakes:    State.mistakeCount,
    totalTyped:  total,
    textLength:  State.practiceText.length,
    practiceText: State.practiceText,
    date:        new Date().toLocaleString(),
  };

  // Save to localStorage
  localStorage.setItem('ctt_lastResult', JSON.stringify(result));

  // Show completion animation then navigate
  showCompletionBurst(() => { populateResultScreen(result); navigateTo('results'); });
}

function showCompletionBurst(callback) {
  const overlay = document.getElementById('completion-overlay');
  overlay.classList.remove('hidden');
  setTimeout(() => {
    overlay.classList.add('hidden');
    if (callback) callback();
  }, 900);
}

/* ============================================================
   11. RESULT SCREEN
   ============================================================ */
function populateResultScreen(r) {
  document.getElementById('res-wpm').textContent       = r.wpm;
  document.getElementById('res-cpm').textContent       = r.cpm;
  document.getElementById('res-acc').textContent       = `${r.acc}%`;
  document.getElementById('res-time').textContent      = r.time;
  document.getElementById('res-correct').textContent   = r.correct;
  document.getElementById('res-mistakes').textContent  = r.mistakes;
  document.getElementById('res-total-typed').textContent = r.totalTyped;
  document.getElementById('res-text-len').textContent  = r.textLength;

  // Performance message
  let msg, trophy;
  if (r.acc >= 95)      { msg = '🌟 Excellent typing accuracy!';              trophy = '🏆'; }
  else if (r.acc >= 85) { msg = '👍 Good performance. Keep practicing!';       trophy = '🥇'; }
  else if (r.acc >= 70) { msg = '📈 Average performance. Focus on accuracy.';  trophy = '🥈'; }
  else                  { msg = '💪 Needs more practice. Type slowly and carefully.'; trophy = '🥉'; }

  document.getElementById('result-perf-msg').textContent = msg;
  document.getElementById('result-trophy').textContent    = trophy;

  // Accuracy gauge
  animateGauge(r.acc);
  document.getElementById('gauge-pct').textContent = `${r.acc}%`;
}

function animateGauge(pct) {
  // Arc path length for a semicircle of radius 80 ≈ 251.2
  const total  = 251.2;
  const filled = total * (1 - pct / 100);
  const fill   = document.getElementById('gauge-fill');
  if (fill) {
    fill.style.strokeDashoffset = total;
    setTimeout(() => { fill.style.strokeDashoffset = filled; }, 50);
  }
}

/* ============================================================
   12. RETRY & RESTART
   ============================================================ */
function retryPractice() {
  State.typedChars      = 0;
  State.correctChars    = 0;
  State.mistakeCount    = 0;
  State.startTime       = null;
  State.sessionActive   = false;
  State.sessionComplete = false;
  State.currentIndex    = 0;
  clearIntervals();
  buildTextDisplay();
  resetLiveStats();

  const cdEl = document.getElementById('timer-countdown');
  if (State.timedMode > 0) {
    cdEl.style.display = 'flex';
    document.getElementById('countdown-display').textContent = formatTime(State.timedMode);
  } else { cdEl.style.display = 'none'; }

  navigateTo('practice');
}

function restartPractice() { retryPractice(); }

/* ============================================================
   13. REPORTS
   ============================================================ */
function loadReports() {
  const stored = localStorage.getItem('ctt_lastResult');
  if (!stored) {
    document.getElementById('no-report-msg').classList.remove('hidden');
    document.getElementById('report-content').classList.add('hidden');
    return;
  }
  const r = JSON.parse(stored);
  document.getElementById('no-report-msg').classList.add('hidden');
  document.getElementById('report-content').classList.remove('hidden');

  document.getElementById('rep-wpm').textContent     = r.wpm;
  document.getElementById('rep-acc').textContent     = `${r.acc}%`;
  document.getElementById('rep-mistakes').textContent = r.mistakes;
  document.getElementById('rep-time').textContent    = r.time;
  document.getElementById('report-date').textContent = r.date;

  const preview = r.practiceText ? r.practiceText.slice(0, 200) + (r.practiceText.length > 200 ? '…' : '') : '--';
  document.getElementById('rep-text-preview').textContent = preview;
}

function clearReport() {
  localStorage.removeItem('ctt_lastResult');
  loadReports();
}

/* ============================================================
   14. EXPORT RESULT
   ============================================================ */
function exportResult() {
  const stored = localStorage.getItem('ctt_lastResult');
  if (!stored) return;
  const r = JSON.parse(stored);
  const text = [
    '====================================',
    '   CUSTOM TYPING TUTOR — RESULT',
    '====================================',
    `Date          : ${r.date}`,
    `WPM           : ${r.wpm}`,
    `CPM           : ${r.cpm}`,
    `Accuracy      : ${r.acc}%`,
    `Time Taken    : ${r.time}`,
    `Correct Chars : ${r.correct}`,
    `Mistakes      : ${r.mistakes}`,
    `Total Typed   : ${r.totalTyped}`,
    `Text Length   : ${r.textLength}`,
    '------------------------------------',
    'Practiced Text:',
    r.practiceText || '--',
    '====================================',
  ].join('\n');

  const blob = new Blob([text], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `typing-result-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ============================================================
   15. UTILITY HELPERS
   ============================================================ */
/**
 * Formats seconds into M:SS string.
 * @param {number} seconds
 * @returns {string}
 */
function formatTime(seconds) {
  if (isNaN(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Capitalises the first letter of a string.
 * @param {string} str
 * @returns {string}
 */
function capitalise(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

/* ============================================================
   16. INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  // Restore dark mode preference
  const savedDark = localStorage.getItem('ctt_darkMode');
  if (savedDark === 'true') {
    State.darkMode = true;
    document.documentElement.setAttribute('data-theme', 'dark');
    document.getElementById('dark-mode-toggle').textContent = '☀️';
  }

  // Start on home screen
  navigateTo('home');

  // Update counters in case textarea has content
  updateTextCounters();
});
