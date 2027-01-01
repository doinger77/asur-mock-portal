/* =====================================================================
   ASUR MOCK PORTAL - UNIFIED MOCK BAR FINAL (mock-bar.js)
   Features:
   - Block Default 60-Min tick() Timer
   - 15 / 30 / 45 + Custom (Min) Timer Input & Auto-Submit
   - Top Bar (Back, Title, Pause/Resume, Home, Close)
   - Viewport Height Fix (Prevents Next/Prev Cutting Off)
   - Per-Question Save Button (Clean Text + No Duplicate Options)
   - Maximum 5 Attempts Limit per Mock
   - Complete Attempt-wise Review Snapshot (#1..#5)
   - Global Auto-Fraction (Converts 2/3, 3/8 etc. into Book Style)
   ===================================================================== */
(function () {
  if (window.__ASUR_MOCK_BAR_LOADED__) return;
  window.__ASUR_MOCK_BAR_LOADED__ = true;

  // --- 0. BLOCK OLD DEFAULT 1-HOUR tick() TIMER COMPLETELY ---
  const _origSetInterval = window.setInterval;
  window.setInterval = function (fn, delay, ...args) {
    if (delay === 1000 && fn && fn.name === 'tick') {
      return null;
    }
    return _origSetInterval.call(this, fn, delay, ...args);
  };

  // --- Read URL Params ---
  const params = new URLSearchParams(window.location.search);
  const mockId = params.get('id') || 'mock_' + encodeURIComponent(location.pathname);
  const mockTitle = params.get('title') || document.title.replace(/\s*-\s*असुर\s*$/i, '') || 'Mock Test';
  const reviewIdxParam = params.get('review');
  const MAX_ATTEMPTS = 5;

  // --- Profile-Isolated Storage Keys (Matches index.html) ---
  function getActiveUser() {
    return (localStorage.getItem('asur_active_user') || '').trim();
  }
  function getUserKey(name) {
    return encodeURIComponent(name.toLowerCase().replace(/\s+/g, '_'));
  }
  function getSavedKey() {
    const u = getActiveUser();
    return u ? `asur_u_${getUserKey(u)}_saved` : 'saved_questions_library';
  }
  function getHistoryKey() {
    const u = getActiveUser();
    return u ? `asur_u_${getUserKey(u)}_history_${mockId}` : `history_${mockId}`;
  }
  function getReviewKey() {
    const u = getActiveUser();
    return u ? `asur_u_${getUserKey(u)}_reviews_${mockId}` : `reviews_${mockId}`;
  }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(getHistoryKey())) || []; } catch { return []; }
  }
  function loadReviews() {
    try { return JSON.parse(localStorage.getItem(getReviewKey())) || []; } catch { return []; }
  }
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(getSavedKey())) || []; } catch { return []; }
  }
  function saveList(arr) {
    localStorage.setItem(getSavedKey(), JSON.stringify(arr));
  }

  // --- Inject Styles for Top Bar, Layout Fix, Custom Timer, Save Button, Review Screen & Auto-Fraction ---
  const style = document.createElement('style');
  style.textContent = `
    html, body {
      height: 100% !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
    }
    body { padding-top: 48px !important; }
    .quiz-layout, .quiz-main, #home-screen {
      height: calc(100vh - 48px) !important;
      height: calc(100dvh - 48px) !important;
    }
    .quiz-nav-buttons {
      bottom: 0 !important;
      padding: 12px 16px !important;
    }
    #asur-top-bar {
      position: fixed; top: 0; left: 0; right: 0; height: 48px; z-index: 9999;
      background: #1e293b; color: #f8fafc;
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 12px; gap: 8px;
      font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
      box-shadow: 0 2px 10px rgba(0,0,0,0.25);
    }
    .asur-bar-left, .asur-bar-right { display: flex; align-items: center; gap: 6px; }
    .asur-bar-title {
      font-size: 0.85rem; font-weight: 600; color: #e2e8f0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 38vw;
    }
    .asur-bar-btn {
      border: none; border-radius: 6px; padding: 5px 10px;
      font-size: 0.78rem; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; gap: 4px;
      transition: opacity 0.15s, transform 0.1s;
    }
    .asur-bar-btn:active { transform: scale(0.95); }
    .asur-btn-back { background: #334155; color: #f8fafc; }
    .asur-btn-pause { background: #f59e0b; color: #0f172a; }
    .asur-btn-home { background: #4f46e5; color: #ffffff; }
    .asur-btn-close { background: #ef4444; color: #ffffff; }
    #asur-pause-overlay {
      position: fixed; inset: 0; top: 48px; z-index: 9998;
      background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(6px);
      display: none; flex-direction: column; justify-content: center; align-items: center;
      color: #fff; text-align: center; gap: 14px;
    }
    #asur-pause-overlay h3 { margin: 0; font-size: 1.5rem; }
    .asur-timer-wrap {
      display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end;
    }
    #customTimerInput {
      width: 72px; padding: 5px 8px; border-radius: 8px;
      border: 1px solid rgba(0,0,0,0.2); font-size: 0.9rem; font-weight: 600;
      text-align: center; outline: none; display: none;
    }
    body.dark-mode #customTimerInput {
      background: #161925; color: #e8eaed; border-color: rgba(255,255,255,0.2);
    }
    #asur-save-q-btn {
      margin-left: auto;
      background: rgba(245, 158, 11, 0.12);
      color: #d97706;
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 6px;
      padding: 3px 9px;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
    }
    #asur-save-q-btn.saved {
      background: #f59e0b;
      color: #0f172a;
      border-color: #f59e0b;
    }
    /* Review Screen */
    #asur-review-screen {
      position: fixed; inset: 0; top: 48px; z-index: 9500;
      background: #f8f7f4; color: #18181b;
      overflow-y: auto; padding: 20px 16px 80px;
      font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
    }
    body.dark-mode #asur-review-screen { background: #0c0e11; color: #f4f4f5; }
    .rev-container { max-width: 820px; margin: 0 auto; }
    .rev-header {
      background: #fff; border: 1px solid #e7e5e4; border-radius: 14px;
      padding: 18px 20px; margin-bottom: 16px;
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
    }
    body.dark-mode .rev-header { background: #14171c; border-color: #262a33; }
    .rev-badge { padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .rev-badge.ok { background: #dcfce7; color: #15803d; }
    .rev-badge.bad { background: #fee2e2; color: #b91c1c; }
    .rev-badge.skip { background: #fef3c7; color: #b45309; }
    .rev-q-card {
      background: #fff; border: 1px solid #e7e5e4; border-radius: 14px;
      padding: 16px 18px; margin-bottom: 12px;
    }
    body.dark-mode .rev-q-card { background: #14171c; border-color: #262a33; }
    .rev-opt {
      padding: 9px 12px; border-radius: 8px; border: 1px solid #e7e5e4;
      margin: 6px 0; font-size: 0.92rem;
    }
    body.dark-mode .rev-opt { border-color: #262a33; }
    .rev-opt.correct { background: rgba(16, 185, 129, 0.14); border-color: #10b981; font-weight: 600; }
    .rev-opt.wrong { background: rgba(239, 68, 68, 0.14); border-color: #ef4444; font-weight: 600; }
    .rev-switcher { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
    .rev-tab {
      padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1;
      background: #fff; color: #0f172a; font-size: 0.8rem; font-weight: 600; cursor: pointer;
    }
    body.dark-mode .rev-tab { background: #1c2026; color: #e2e8f0; border-color: #334155; }
    .rev-tab.active { background: #0f766e; color: #fff; border-color: #0f766e; }
    /* Global Auto-Fraction Style */
    .asur-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      line-height: 1.05;
      margin: 0 3px;
      font-size: 0.9em;
      font-weight: 600;
    }
    .asur-frac > span:first-child {
      border-bottom: 1.5px solid currentColor;
      padding: 0 3px 1px 3px;
    }
    .asur-frac > span:last-child {
      padding: 1px 3px 0 3px;
    }
    @media (max-width: 520px) {
      .asur-bar-title { max-width: 28vw; font-size: 0.75rem; }
      .asur-bar-btn { padding: 4px 7px; font-size: 0.72rem; }
    }
  `;
  document.head.appendChild(style);

  // --- Global Auto-Fraction Helper ---
  const FRAC_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE']);
  const FRAC_REGEX = /\b(\d+)\s*\/\s*(\d+)\b/g;

  function formatFractionsInNode(node) {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent || FRAC_SKIP_TAGS.has(parent.tagName) || parent.closest('.asur-frac')) return;
      if (!parent.closest('.q-text, .option-btn, .explanation, .question, .options, .rev-q-card')) return;

      const text = node.nodeValue;
      if (!text || !FRAC_REGEX.test(text)) return;
      FRAC_REGEX.lastIndex = 0;

      const wrapper = document.createElement('span');
      wrapper.innerHTML = text.replace(FRAC_REGEX, '<span class="asur-frac"><span>$1</span><span>$2</span></span>');
      node.replaceWith(...wrapper.childNodes);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (FRAC_SKIP_TAGS.has(node.tagName) || node.classList.contains('asur-frac')) return;
      Array.from(node.childNodes).forEach(formatFractionsInNode);
    }
  }

  // --- Create Top Control Bar ---
  const bar = document.createElement('div');
  bar.id = 'asur-top-bar';
  bar.innerHTML = `
    <div class="asur-bar-left">
      <button class="asur-bar-btn asur-btn-back" id="asurBackBtn">← Back</button>
      <span class="asur-bar-title" title="${mockTitle}">📄 ${mockTitle}</span>
    </div>
    <div class="asur-bar-right">
      <button class="asur-bar-btn asur-btn-pause" id="asurPauseBtn">⏸ Pause</button>
      <button class="asur-bar-btn asur-btn-home" id="asurHomeBtn">🏠 Home</button>
      <button class="asur-bar-btn asur-btn-close" id="asurCloseBtn">✕ Close</button>
    </div>
  `;
  document.body.prepend(bar);

  // --- Pause Overlay ---
  const pauseOverlay = document.createElement('div');
  pauseOverlay.id = 'asur-pause-overlay';
  pauseOverlay.innerHTML = `
    <h3>⏸ Test Paused</h3>
    <p style="opacity:0.8; margin:0;">जब आप तैयार हों तो जारी रखें</p>
    <button class="asur-bar-btn asur-btn-pause" id="asurResumeBtn" style="padding:10px 22px; font-size:0.95rem;">▶ Resume Test</button>
  `;
  document.body.appendChild(pauseOverlay);

  let isPaused = false;
  function goHome() {
    window.location.href = '../../index.html';
  }
  document.getElementById('asurBackBtn').addEventListener('click', () => {
    if (history.length > 1) history.back(); else goHome();
  });
  document.getElementById('asurHomeBtn').addEventListener('click', goHome);
  document.getElementById('asurCloseBtn').addEventListener('click', () => {
    if (confirm('क्या आप इस मॉक से बाहर निकलना चाहते हैं?')) goHome();
  });

  function togglePause(forceState) {
    isPaused = typeof forceState === 'boolean' ? forceState : !isPaused;
    pauseOverlay.style.display = isPaused ? 'flex' : 'none';
    document.getElementById('asurPauseBtn').textContent = isPaused ? '▶ Resume' : '⏸ Pause';
  }
  document.getElementById('asurPauseBtn').addEventListener('click', () => togglePause());
  document.getElementById('asurResumeBtn').addEventListener('click', () => togglePause(false));

  // --- Track User Answers Live for Review Snapshot ---
  const userAnswersMap = {};
  document.addEventListener('click', (e) => {
    const optBtn = e.target.closest('.option-btn');
    if (!optBtn) return;
    const resultsEl = document.getElementById('resultsContainer');
    if (resultsEl && resultsEl.style.display === 'block') return;

    const heading = document.querySelector('#questionArea .q-meta-container h5')?.textContent || '';
    const numMatch = heading.match(/(\d+)/);
    const qIdx = numMatch ? parseInt(numMatch[1], 10) - 1 : -1;
    if (qIdx < 0) return;

    const clickedOpt = parseInt(optBtn.dataset.i, 10);
    if (isNaN(clickedOpt)) return;

    if (userAnswersMap[qIdx] === clickedOpt) delete userAnswersMap[qIdx];
    else userAnswersMap[qIdx] = clickedOpt;
  }, true);

  // --- Build & Show Full Review Screen (For Any Attempt #1..#5) ---
  function openReviewScreen(attemptIndex) {
    const reviews = loadReviews();
    if (!reviews.length) {
      alert('इस मॉक के लिए अभी कोई सेव किया हुआ रिव्यू नहीं है।');
      return;
    }
    const idx = Math.max(0, Math.min(attemptIndex, reviews.length - 1));
    const snap = reviews[idx];

    const old = document.getElementById('asur-review-screen');
    if (old) old.remove();

    const screen = document.createElement('div');
    screen.id = 'asur-review-screen';

    const tabsHtml = reviews.map((r, i) => `
      <button class="rev-tab ${i === idx ? 'active' : ''}" data-ridx="${i}">
        Attempt #${r.attemptNo || (reviews.length - i)} (${r.date})
      </button>
    `).join('');

    const cardsHtml = (snap.items || []).map((item, qNo) => {
      let badge = '<span class="rev-badge skip">Skipped</span>';
      if (item.userOpt !== null && item.userOpt !== undefined) {
        badge = (item.userOpt === item.correctOpt)
          ? '<span class="rev-badge ok">✓ Correct</span>'
          : '<span class="rev-badge bad">✗ Wrong</span>';
      }
      const optsHtml = (item.options || []).map((optText, oIdx) => {
        let cls = 'rev-opt';
        let tag = '';
        if (oIdx === item.correctOpt) { cls += ' correct'; tag = ' <small>(सही जवाब)</small>'; }
        else if (oIdx === item.userOpt && item.userOpt !== item.correctOpt) { cls += ' wrong'; tag = ' <small>(आपका जवाब)</small>'; }
        return `<div class="${cls}">${optText}${tag}</div>`;
      }).join('');
      const expHtml = (item.explanation && item.explanation.trim() && item.explanation.trim() !== 'Not available.')
        ? `<div style="margin-top:10px; padding:10px 12px; border-radius:8px; background:rgba(15,118,110,0.08); border-left:3px solid #0f766e; font-size:0.88rem; line-height:1.55; white-space:pre-line;"><strong>💡 Explanation:</strong>\n${item.explanation}</div>`
        : '';
      return `
        <div class="rev-q-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong>Q${qNo + 1}.</strong> ${badge}
          </div>
          <div style="margin-bottom:10px; line-height:1.5; white-space:pre-line;">${item.question}</div>
          ${optsHtml}
          ${expHtml}
        </div>
      `;
    }).join('');

    screen.innerHTML = `
      <div class="rev-container">
        <div class="rev-header">
          <div>
            <h3 style="margin:0 0 4px;">📊 Attempt #${snap.attemptNo || (reviews.length - idx)} Review</h3>
            <div style="font-size:0.84rem; opacity:0.75;">${snap.date} • ${snap.time} | Score: <b>${snap.score}/${snap.total}</b> | ✓ ${snap.correct} | ✗ ${snap.incorrect} | – ${snap.unattempted}</div>
          </div>
          <button class="asur-bar-btn asur-btn-close" id="closeRevBtn">Close Review</button>
        </div>
        <div class="rev-switcher">${tabsHtml}</div>
        ${cardsHtml}
      </div>
    `;
    document.body.appendChild(screen);
    formatFractionsInNode(screen);

    document.getElementById('closeRevBtn').addEventListener('click', () => screen.remove());
    screen.querySelectorAll('.rev-tab').forEach(btn => {
      btn.addEventListener('click', () => openReviewScreen(parseInt(btn.dataset.ridx, 10)));
    });
  }

  // --- 1. 15 / 30 / 45 + Custom Time Input & 5-Attempt Limit on Home Screen ---
  function injectCustomTimerDropdown() {
    const details = document.querySelector('#home-screen .test-details');
    if (!details || document.getElementById('customTimerSelect')) return;

    const hist = loadHistory();
    const attemptsUsed = hist.length;

    const p = document.createElement('p');
    p.innerHTML = `
      <span>Set Time</span>
      <span class="asur-timer-wrap">
        <select id="customTimerSelect" class="home-select" aria-label="Select Test Duration">
          <option value="15">15 Minutes</option>
          <option value="30" selected>30 Minutes</option>
          <option value="45">45 Minutes</option>
          <option value="custom">Custom (Min)</option>
        </select>
        <input type="number" id="customTimerInput" min="1" max="300" placeholder="Min" value="10" aria-label="Custom Minutes" />
      </span>
    `;
    details.appendChild(p);

    const attemptP = document.createElement('p');
    attemptP.innerHTML = `<span>Attempts</span> <span>${attemptsUsed} / ${MAX_ATTEMPTS}</span>`;
    details.appendChild(attemptP);

    if (loadReviews().length > 0) {
      const revBtn = document.createElement('button');
      revBtn.type = 'button';
      revBtn.style.cssText = 'width:100%; margin-top:10px; padding:10px; border-radius:10px; border:1px solid #0f766e; background:rgba(15,118,110,0.08); color:#0f766e; font-weight:700; cursor:pointer;';
      revBtn.textContent = `📊 Review Past Attempts (${loadReviews().length})`;
      revBtn.addEventListener('click', () => openReviewScreen(0));
      details.parentElement.appendChild(revBtn);
    }

    const startBtn = document.getElementById('startQuizBtn');
    if (attemptsUsed >= MAX_ATTEMPTS && startBtn) {
      const lockMsg = document.createElement('div');
      lockMsg.style.cssText = 'margin-top:12px; padding:10px; border-radius:10px; background:#fee2e2; color:#b91c1c; font-weight:700; font-size:0.9rem;';
      lockMsg.textContent = `आप इस मॉक को अधिकतम ${MAX_ATTEMPTS} बार दे चुके हैं। अब आप केवल पुराने अटेम्प्ट Review कर सकते हैं।`;
      details.parentElement.appendChild(lockMsg);

      const blockStart = _origSetInterval.call(window, () => {
        if (!startBtn.disabled) {
          startBtn.disabled = true;
          startBtn.textContent = `Limit Reached (${MAX_ATTEMPTS}/${MAX_ATTEMPTS})`;
          clearInterval(blockStart);
        }
      }, 300);
      return;
    }

    const select = document.getElementById('customTimerSelect');
    const customInput = document.getElementById('customTimerInput');
    const homeTime = document.getElementById('homeTime');

    function getSelectedMinutes() {
      if (select.value === 'custom') {
        const val = parseInt(customInput.value, 10);
        return (!isNaN(val) && val > 0) ? val : 1;
      }
      return parseInt(select.value, 10) || 30;
    }

    function syncTimeLabel() {
      const mins = getSelectedMinutes();
      if (homeTime) homeTime.textContent = `${mins} Minutes`;
      try {
        if (typeof quizData !== 'undefined' && quizData.settings) {
          quizData.settings.totalTimeSec = mins * 60;
        }
      } catch {}
    }

    select.addEventListener('change', () => {
      if (select.value === 'custom') {
        customInput.style.display = 'inline-block';
        customInput.focus();
      } else {
        customInput.style.display = 'none';
      }
      syncTimeLabel();
    });

    customInput.addEventListener('input', syncTimeLabel);

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        const mins = getSelectedMinutes();
        sessionStorage.setItem('asur_custom_mins_' + mockId, String(mins));
        startCustomTimerWatcher(mins);
      }, { once: false });
    }
  }

  // --- 2. Enforce Custom Timer & Auto-Submit ---
  let watcherInterval = null;
  function startCustomTimerWatcher(customMins) {
    if (watcherInterval) clearInterval(watcherInterval);
    let leftSec = customMins * 60;

    const renderClock = () => {
      const m = String(Math.floor(leftSec / 60)).padStart(2, '0');
      const s = String(leftSec % 60).padStart(2, '0');
      const headerDisp = document.getElementById('headerTimerDisp');
      const minEl = document.getElementById('minutes');
      const secEl = document.getElementById('seconds');
      const prog = document.getElementById('timeProgress');

      if (headerDisp) headerDisp.textContent = `${m}:${s}`;
      if (minEl) minEl.textContent = m;
      if (secEl) secEl.textContent = s;
      if (prog) {
        const pct = (leftSec / (customMins * 60)) * 100;
        prog.style.width = pct + '%';
        if (pct < 25) prog.className = 'progress-bar bg-danger';
        else if (pct < 50) prog.className = 'progress-bar bg-warning';
        else prog.className = 'progress-bar bg-primary';
      }
    };
    renderClock();

    watcherInterval = _origSetInterval.call(window, () => {
      if (isPaused) return;
      const resultsEl = document.getElementById('resultsContainer');
      if (resultsEl && resultsEl.style.display === 'block') {
        clearInterval(watcherInterval);
        saveAttemptToHistory();
        return;
      }

      leftSec = Math.max(0, leftSec - 1);
      renderClock();

      if (leftSec <= 0) {
        clearInterval(watcherInterval);
        const submitBtn = document.getElementById('submitBtn');
        if (submitBtn) {
          const origConfirm = window.confirm;
          window.confirm = () => true;
          submitBtn.click();
          window.confirm = origConfirm;
        }
      }
    }, 1000);
  }

  // --- Save Attempt Score + Complete Review Snapshot ---
  let historySaved = false;
  function saveAttemptToHistory() {
    if (historySaved) return;
    const scoreText = document.querySelector('#resultsContainer .fs-4')?.textContent || '';
    const match = scoreText.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (!match) return;

    historySaved = true;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB');
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    const hist = loadHistory();
    const attemptNo = hist.length + 1;

    hist.unshift({
      attemptNo,
      score: parseFloat(match[1]),
      total: parseFloat(match[2]),
      date: dateStr,
      time: timeStr
    });
    localStorage.setItem(getHistoryKey(), JSON.stringify(hist.slice(0, MAX_ATTEMPTS)));

    try {
      let correct = 0, incorrect = 0, unattempted = 0;
      const items = (typeof quizData !== 'undefined' && Array.isArray(quizData.questions))
        ? quizData.questions.map((q, idx) => {
            const userOpt = (userAnswersMap[idx] !== undefined) ? userAnswersMap[idx] : null;
            if (userOpt === null) unattempted++;
            else if (userOpt === q.correctIndex) correct++;
            else incorrect++;
            return {
              question: q.text,
              options: q.options,
              correctOpt: q.correctIndex,
              userOpt,
              explanation: q.explanation || q.solution_text || ''
            };
          })
        : [];

      const reviews = loadReviews();
      reviews.unshift({
        attemptNo,
        score: parseFloat(match[1]),
        total: parseFloat(match[2]),
        correct,
        incorrect,
        unattempted,
        date: dateStr,
        time: timeStr,
        items
      });
      localStorage.setItem(getReviewKey(), JSON.stringify(reviews.slice(0, MAX_ATTEMPTS)));
    } catch (e) {
      console.warn('Could not save review snapshot:', e);
    }
  }

  // --- 3. Save Question (☆) Button Injection (Clean Text + No Duplicate Options) ---
  function injectSaveButton() {
    const metaRow = document.querySelector('#questionArea .q-meta-container');
    if (!metaRow || document.getElementById('asur-save-q-btn')) return;

    const qHeading = metaRow.querySelector('h5')?.textContent || 'Q';
    const qTextEl = document.querySelector('#questionArea .q-text');
    if (!qTextEl) return;

    const uniqueKey = `${mockId}__${qHeading}`;

    const btn = document.createElement('button');
    btn.id = 'asur-save-q-btn';
    btn.type = 'button';

    const syncState = () => {
      const list = loadSaved();
      const exists = list.some(item => item.uid === uniqueKey);
      btn.classList.toggle('saved', exists);
      btn.textContent = exists ? '★ Saved' : '☆ Save';
    };

    btn.addEventListener('click', () => {
      const list = loadSaved();
      const idx = list.findIndex(item => item.uid === uniqueKey);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        // Clean question text (strip <style> / <script> tags & raw HTML)
        const cleanDiv = document.createElement('div');
        cleanDiv.innerHTML = qTextEl.innerHTML;
        cleanDiv.querySelectorAll('style, script').forEach(el => el.remove());
        const cleanQuestionText = (cleanDiv.innerText || cleanDiv.textContent || '').replace(/\s+/g, ' ').trim();

        // Extract clean & unique options (no duplicates)
        const rawOpts = Array.from(document.querySelectorAll('#questionArea .option-btn'))
          .map(optBtn => {
            const c = optBtn.cloneNode(true);
            c.querySelectorAll('style, script').forEach(el => el.remove());
            return (c.innerText || c.textContent || '').replace(/\s+/g, ' ').trim();
          })
          .filter(Boolean);
        const uniqueOpts = [...new Set(rawOpts)];

        list.unshift({
          uid: uniqueKey,
          mockId,
          mockTitle,
          qLabel: qHeading,
          question: cleanQuestionText,
          questionText: cleanQuestionText,
          options: uniqueOpts,
          savedAt: new Date().toLocaleDateString('en-GB')
        });
      }
      saveList(list);
      syncState();
    });

    metaRow.parentElement.appendChild(btn);
    syncState();
  }

  // --- Initialize on DOM Ready & Watch Question Changes ---
  function init() {
    injectCustomTimerDropdown();

    if (reviewIdxParam !== null) {
      const rIdx = parseInt(reviewIdxParam, 10);
      if (!isNaN(rIdx)) {
        setTimeout(() => openReviewScreen(rIdx), 150);
      }
    }

    const qArea = document.getElementById('questionArea');
    if (qArea) {
      formatFractionsInNode(qArea);
      const obs = new MutationObserver(() => {
        injectSaveButton();
        formatFractionsInNode(qArea);
      });
      obs.observe(qArea, { childList: true, subtree: true });
    }
    const resArea = document.getElementById('resultsContainer');
    if (resArea) {
      const resObs = new MutationObserver(() => {
        if (resArea.style.display === 'block') saveAttemptToHistory();
      });
      resObs.observe(resArea, { attributes: true, attributeFilter: ['style'], childList: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();