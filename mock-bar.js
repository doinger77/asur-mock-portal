(function() {
  const params = new URLSearchParams(window.location.search);
  const rawTitle = (typeof TEST_TOPIC !== 'undefined' ? TEST_TOPIC : null) ||
                   params.get('title') ||
                   window.location.pathname.split('/').pop().replace('.html', '');
  const mockId = params.get('id') || 'mock_' + encodeURIComponent(rawTitle);

  // User Profile Isolation
  const activeUser = (localStorage.getItem('asur_active_user') || '').trim();
  const userPrefix = activeUser ? `asur_u_${encodeURIComponent(activeUser.toLowerCase().replace(/\s+/g, '_'))}_` : '';
  const PROGRESS_KEY = `${userPrefix}progress_${mockId}`;
  const HISTORY_KEY = userPrefix ? `${userPrefix}history_${mockId}` : `history_${mockId}`;
  const SAVED_KEY = userPrefix ? `${userPrefix}saved` : 'saved_questions_library';

  let isPaused = false;
  let remainingSeconds = 60 * 60;
  let customTimerInterval = null;
  let customTimerStarted = false;
  let autoSubmittedOnce = false;

  const realDateNow = Date.now.bind(Date);
  let pausedAt = 0, totalPausedMs = 0;
  Date.now = function() {
    if (isPaused) return pausedAt - totalPausedMs;
    return realDateNow() - totalPausedMs;
  };

  function formatTime(sec) {
    if (sec < 0) sec = 0;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function hideOldTimer() {
    const selectors = [
      '#timer', '#quiz-timer', '#quizTimer', '#time-display', '#countdown',
      '.timer', '.quiz-timer', '.timer-display', '.timer-container', '.time-left'
    ];
    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (el.id !== 'asurLiveTimer' && !el.closest('#asurTopBar')) {
          el.style.setProperty('display', 'none', 'important');
        }
      });
    });
    const quizScreen = document.getElementById('quiz-screen');
    if (quizScreen) {
      quizScreen.querySelectorAll('span, div, b, strong, p').forEach(el => {
        if (el.id === 'asurLiveTimer' || el.closest('#asurTopBar')) return;
        if (el.children.length <= 1 && /^\d{1,2}:\d{2}(:\d{2})?$/.test((el.textContent || '').trim())) {
          el.style.setProperty('display', 'none', 'important');
        }
      });
    }
  }

  function startRealCountdown(minutes) {
    const parsedMin = parseFloat(minutes);
    remainingSeconds = (!isNaN(parsedMin) && parsedMin > 0) ? Math.round(parsedMin * 60) : 60 * 60;
    customTimerStarted = true;
    autoSubmittedOnce = false;
    if (customTimerInterval) clearInterval(customTimerInterval);

    const badge = document.getElementById('asurLiveTimer');
    if (badge) {
      badge.style.display = 'inline-flex';
      badge.innerText = '⏱ ' + formatTime(remainingSeconds);
      badge.style.background = remainingSeconds <= 300 ? '#dc2626' : '#1e293b';
      badge.style.color = remainingSeconds <= 300 ? '#fff' : '#38bdf8';
    }
    hideOldTimer();

    customTimerInterval = setInterval(() => {
      if (isPaused) return;
      const quizScreen = document.getElementById('quiz-screen');
      const resultsBox = document.getElementById('resultsContainer');
      if (resultsBox && resultsBox.style.display === 'block') {
        clearInterval(customTimerInterval);
        if (badge) badge.style.display = 'none';
        return;
      }
      if (!quizScreen || quizScreen.style.display !== 'block') return;

      hideOldTimer();
      remainingSeconds--;
      if (badge) {
        badge.innerText = '⏱ ' + formatTime(remainingSeconds);
        badge.style.background = remainingSeconds <= 300 ? '#dc2626' : '#1e293b';
        badge.style.color = remainingSeconds <= 300 ? '#fff' : '#38bdf8';
      }
      if (remainingSeconds <= 0 && !autoSubmittedOnce) {
        autoSubmittedOnce = true;
        clearInterval(customTimerInterval);
        triggerAutoSubmit();
      }
    }, 1000);
  }

  function triggerAutoSubmit() {
    const origConfirm = window.confirm;
    window.confirm = function() { return true; };
    try {
      const submitBtn = document.getElementById('submitBtn') ||
                        document.getElementById('submitQuizBtn') ||
                        document.querySelector('button[onclick*="submit"]') ||
                        Array.from(document.querySelectorAll('button')).find(b => /submit/i.test(b.innerText));
      if (submitBtn) submitBtn.click();
      else if (typeof submitQuiz === 'function') submitQuiz();
      setTimeout(() => {
        const modalConfirm = document.querySelector('#confirmSubmitBtn, .confirm-submit-btn, #submitModal .btn-primary, #submitModal .btn-success, #submitModal .btn-danger');
        if (modalConfirm) modalConfirm.click();
      }, 150);
    } finally {
      setTimeout(() => { window.confirm = origConfirm; }, 500);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div');
    bar.id = 'asurTopBar';
    bar.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 48px;
      background: #0f172a; color: white; display: flex;
      justify-content: space-between; align-items: center;
      padding: 0 10px; box-sizing: border-box; z-index: 99999;
      font-family: 'Inter', -apple-system, sans-serif;
      box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    `;
    bar.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; overflow:hidden;">
        <button id="asurBackBtn" style="background:#334155; color:white; border:none; padding:5px 8px; border-radius:4px; cursor:pointer; font-size:12px;">← Back</button>
        <span style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:26vw;">
          📝 ${rawTitle}
        </span>
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span id="asurLiveTimer" style="display:none; align-items:center; background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:4px 9px; border-radius:5px; font-size:13px; font-weight:700; font-variant-numeric:tabular-nums;">⏱ 60:00</span>
        <button id="asurPauseBtn" style="background:#f59e0b; color:#000; border:none; padding:5px 9px; border-radius:4px; cursor:pointer; font-size:12px; font-weight:700;">⏸ Pause</button>
        <a href="../../index.html" style="background:#4f46e5; color:white; text-decoration:none; padding:5px 8px; border-radius:4px; font-size:12px; font-weight:600;">🏠 Home</a>
        <button id="asurCloseBtn" style="background:#ef4444; color:white; border:none; padding:5px 8px; border-radius:4px; cursor:pointer; font-size:12px; font-weight:600;">✕ Close</button>
      </div>
    `;
    document.body.prepend(bar);
    document.body.style.paddingTop = '48px';

    const fixStyle = document.createElement('style');
    fixStyle.innerHTML = `
      html, body { height: 100% !important; overflow: hidden !important; }
      body { box-sizing: border-box !important; }
      .quiz-layout { height: calc(100vh - 48px) !important; height: calc(100dvh - 48px) !important; }
      .quiz-main { height: calc(100vh - 48px) !important; height: calc(100dvh - 48px) !important; }
      #home-screen { height: calc(100vh - 48px) !important; height: calc(100dvh - 48px) !important; }
      .quiz-nav-buttons { bottom: 0 !important; padding: 12px 16px !important; }
      #timer, #quiz-timer, #quizTimer, .timer, .quiz-timer, .timer-container { display: none !important; }
    `;
    document.head.appendChild(fixStyle);

    injectCustomTimerSelector();

    document.getElementById('asurBackBtn').onclick = () => { saveCurrentProgress(); history.back(); };
    document.getElementById('asurCloseBtn').onclick = () => {
      saveCurrentProgress();
      if (confirm('क्या आप इस मॉक को बंद करना चाहते हैं? आपका प्रोग्रेस सेव रहेगा।')) {
        window.location.href = '../../index.html';
      }
    };

    const overlay = document.createElement('div');
    overlay.id = 'asurPauseOverlay';
    overlay.style.cssText = `
      position: fixed; inset: 0; background: rgba(15, 23, 42, 0.92);
      backdrop-filter: blur(8px); display: none; flex-direction: column;
      justify-content: center; align-items: center; z-index: 100000;
      color: white; font-family: 'Inter', sans-serif; text-align: center; padding: 20px;
    `;
    overlay.innerHTML = `
      <div style="background:#1e293b; padding:30px 25px; border-radius:16px; max-width:340px; width:100%;">
        <div style="font-size:40px; margin-bottom:10px;">⏸️</div>
        <h3 style="margin:0 0 8px 0;">Test Paused</h3>
        <p style="color:#94a3b8; font-size:14px; margin:0 0 22px 0;">${rawTitle}<br>टाइमर और उत्तर सुरक्षित हैं।</p>
        <button id="asurResumeBtn" style="width:100%; background:#10b981; color:white; border:none; padding:12px; border-radius:8px; font-size:16px; font-weight:700; cursor:pointer; margin-bottom:10px;">▶ Resume Test</button>
        <a href="../../index.html" style="display:block; background:#334155; color:white; text-decoration:none; padding:10px; border-radius:8px; font-size:14px; font-weight:600;">🏠 Save & Go Home</a>
      </div>
    `;
    document.body.appendChild(overlay);

    document.getElementById('asurPauseBtn').addEventListener('click', () => {
      const quizScreen = document.getElementById('quiz-screen');
      const resultsBox = document.getElementById('resultsContainer');
      if (!quizScreen || quizScreen.style.display !== 'block' || (resultsBox && resultsBox.style.display === 'block')) {
        alert('मॉक शुरू होने के बाद ही Pause काम करेगा।');
        return;
      }
      if (!isPaused) { isPaused = true; pausedAt = realDateNow(); saveCurrentProgress(); overlay.style.display = 'flex'; }
    });
    document.getElementById('asurResumeBtn').addEventListener('click', () => {
      if (isPaused) { totalPausedMs += (realDateNow() - pausedAt); isPaused = false; overlay.style.display = 'none'; }
    });

    checkAndShowResumeBanner();

    const observer = new MutationObserver(() => {
      injectSaveButton();
      captureFinalScore();
      if (customTimerStarted) hideOldTimer();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    setInterval(saveCurrentProgress, 2000);
    document.addEventListener('click', (e) => {
      if (e.target.closest('.option-btn') || e.target.closest('.q-tile') || e.target.closest('#nextBtn') || e.target.closest('#prevBtn')) {
        setTimeout(saveCurrentProgress, 200);
      }
    });
  });

  function injectCustomTimerSelector() {
    const detailsBox = document.querySelector('.test-details');
    const startBtn = document.getElementById('startQuizBtn');
    if (!detailsBox || !startBtn || document.getElementById('asurTimerRow')) return;

    const row = document.createElement('p');
    row.id = 'asurTimerRow';
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';
    row.innerHTML = `
      <span>Set Time</span>
      <span style="display:flex; align-items:center; gap:6px;">
        <select id="asurCustomTimeSelect" class="home-select" aria-label="Select Custom Timer">
          <option value="25">25 Minutes</option>
          <option value="30">30 Minutes</option>
          <option value="45">45 Minutes</option>
          <option value="60" selected>60 Minutes (1 Hour)</option>
          <option value="custom">Custom (Min)</option>
        </select>
        <input id="asurCustomMinInput" type="number" min="1" max="180" value="5" placeholder="Min"
          style="display:none; width:68px; padding:6px 8px; border-radius:6px; border:1px solid #cbd5e1; font-size:13px; text-align:center;" />
      </span>
    `;
    detailsBox.appendChild(row);

    const sel = document.getElementById('asurCustomTimeSelect');
    const inp = document.getElementById('asurCustomMinInput');
    sel.addEventListener('change', () => {
      inp.style.display = sel.value === 'custom' ? 'inline-block' : 'none';
      if (sel.value === 'custom') inp.focus();
    });
    startBtn.addEventListener('click', () => {
      let chosenMin = sel.value === 'custom' ? (parseFloat(inp.value) || 5) : (parseInt(sel.value) || 60);
      startRealCountdown(chosenMin);
    }, true);
  }

  function saveCurrentProgress() {
    const quizScreen = document.getElementById('quiz-screen');
    const resultsBox = document.getElementById('resultsContainer');
    if (!quizScreen || quizScreen.style.display !== 'block') return;
    if (resultsBox && resultsBox.style.display === 'block') return;

    const currentQEl = document.querySelector('.q-meta-container h5');
    const currentQNum = currentQEl ? parseInt(currentQEl.innerText.replace(/\D/g, '')) || 1 : 1;
    let data = JSON.parse(localStorage.getItem(PROGRESS_KEY)) || { currentQ: 1, answers: {}, savedAt: '' };
    data.currentQ = currentQNum;
    if (customTimerStarted) data.remainingSeconds = remainingSeconds;

    const selectedBtn = document.querySelector('.option-btn.selected');
    if (selectedBtn && selectedBtn.dataset.i !== undefined) data.answers[currentQNum] = parseInt(selectedBtn.dataset.i);
    data.savedAt = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
  }

  function checkAndShowResumeBanner() {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (!saved || !saved.currentQ) return;
    const homeWrapper = document.querySelector('.home-content-wrapper');
    const startBtn = document.getElementById('startQuizBtn');
    if (!homeWrapper || !startBtn) return;

    const banner = document.createElement('div');
    banner.style.cssText = 'background:#fef3c7; border:1px solid #f59e0b; color:#92400e; padding:12px; border-radius:10px; margin-top:12px; text-align:center; font-size:13px;';
    banner.innerHTML = `
      <div style="margin-bottom:8px;"><b>पिछला मॉक अधूरा है</b> (Q#${saved.currentQ} • ${Object.keys(saved.answers || {}).length} उत्तर सेव • ${saved.savedAt || ''})</div>
      <div style="display:flex; gap:8px; justify-content:center;">
        <button id="asurAutoResumeBtn" type="button" style="background:#10b981; color:white; border:none; padding:8px 14px; border-radius:6px; font-weight:700; cursor:pointer;">↻ Resume करें</button>
        <button id="asurDiscardResumeBtn" type="button" style="background:#e2e8f0; color:#334155; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer;">✕ नया शुरू</button>
      </div>
    `;
    homeWrapper.appendChild(banner);

    document.getElementById('asurDiscardResumeBtn').onclick = () => { localStorage.removeItem(PROGRESS_KEY); banner.remove(); };
    document.getElementById('asurAutoResumeBtn').onclick = () => {
      if (startBtn.disabled) { alert('1 सेकंड रुकें, सवाल लोड हो रहे हैं...'); return; }
      startBtn.click();
      if (saved.remainingSeconds && saved.remainingSeconds > 0) remainingSeconds = saved.remainingSeconds;
      setTimeout(() => {
        const tiles = document.querySelectorAll('.q-tile');
        Object.keys(saved.answers || {}).forEach(qNumStr => {
          const qIdx = parseInt(qNumStr) - 1;
          if (tiles[qIdx]) {
            tiles[qIdx].click();
            const optBtn = document.querySelector(`.option-btn[data-i="${saved.answers[qNumStr]}"]`);
            if (optBtn && !optBtn.classList.contains('selected')) optBtn.click();
          }
        });
        if (tiles[saved.currentQ - 1]) tiles[saved.currentQ - 1].click();
      }, 300);
    };
  }

  function injectSaveButton() {
    const metaBox = document.querySelector('.q-meta-container');
    if (!metaBox || document.getElementById('asurSaveQBtn')) return;
    const qTextEl = document.querySelector('.q-text');
    const qLabel = metaBox.querySelector('h5')?.innerText.trim() || 'Q';
    const qId = `${mockId}_${qLabel}`;
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
    const isSaved = saved.some(item => item.id === qId);

    const btn = document.createElement('button');
    btn.id = 'asurSaveQBtn';
    btn.type = 'button';
    btn.innerHTML = isSaved ? '⭐ Saved' : '☆ Save';
    btn.style.cssText = `
      background: ${isSaved ? '#f59e0b' : 'rgba(79,70,229,0.1)'};
      color: ${isSaved ? '#000' : '#4f46e5'};
      border: 1px solid ${isSaved ? '#d97706' : 'rgba(79,70,229,0.3)'};
      padding: 2px 8px; border-radius: 4px; font-size: 0.78rem;
      font-weight: 600; cursor: pointer; margin-left: auto;
    `;
    btn.onclick = () => {
      let list = JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
      const idx = list.findIndex(item => item.id === qId);
      if (idx > -1) {
        list.splice(idx, 1);
        btn.innerHTML = '☆ Save'; btn.style.background = 'rgba(79,70,229,0.1)'; btn.style.color = '#4f46e5'; btn.style.borderColor = 'rgba(79,70,229,0.3)';
      } else {
        const opts = Array.from(document.querySelectorAll('.option-btn')).map(b => b.innerText.trim());
        list.unshift({ id: qId, mockName: rawTitle, qLabel, question: qTextEl?.innerText.trim() || '', options: opts, date: new Date().toLocaleDateString('en-IN') });
        btn.innerHTML = '⭐ Saved'; btn.style.background = '#f59e0b'; btn.style.color = '#000'; btn.style.borderColor = '#d97706';
      }
      localStorage.setItem(SAVED_KEY, JSON.stringify(list));
    };
    metaBox.appendChild(btn);
  }

  // 🔹 NEW FEATURE: Render Last 4 Attempts Analysis Record
  function renderFourAttemptsAnalysis(resBox, history) {
    if (!resBox || document.getElementById('asurAttemptsAnalysisBox')) return;
    const lastFour = history.slice(0, 4);
    if (lastFour.length === 0) return;

    const labels = ['1st Attempt (सबसे नया)', '2nd Attempt', '3rd Attempt', '4th Attempt'];
    const box = document.createElement('div');
    box.id = 'asurAttemptsAnalysisBox';
    box.style.cssText = `
      margin: 20px auto; max-width: 680px; background: #f8fafc;
      border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;
      text-align: left; font-family: 'Inter', -apple-system, sans-serif;
    `;

    let rowsHtml = lastFour.map((item, idx) => {
      const pctNum = Math.min(100, Math.max(0, Math.round((item.score / (item.total || 1)) * 100)));
      const barColor = pctNum >= 75 ? '#10b981' : (pctNum >= 50 ? '#f59e0b' : '#ef4444');
      return `
        <div class="asur-attempt-card" data-idx="${idx}" style="
          background: #ffffff; border: 1.5px solid ${idx === 0 ? '#4f46e5' : '#e2e8f0'};
          border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; cursor: pointer;
          transition: all 0.2s ease;
        ">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
            <span style="font-weight:700; color:#1e293b; font-size:13.5px;">
              ${labels[idx]}
            </span>
            <span style="font-size:12px; color:#64748b;">
              📅 ${item.date || '-'} • 🕒 ${item.time || '-'}
            </span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; margin-bottom:6px;">
            <span style="color:#334155;"><b>सही / कुल:</b> ${item.score} / ${item.total}</span>
            <span style="font-weight:700; color:${barColor};">${item.pct || (pctNum + '%')}</span>
          </div>
          <div style="width:100%; height:7px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
            <div style="width:${pctNum}%; height:100%; background:${barColor}; border-radius:999px;"></div>
          </div>
        </div>
      `;
    }).join('');

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h5 style="margin:0; font-size:15px; font-weight:700; color:#0f172a;">📊 पिछले 4 अटेम्प्ट्स का एनालिसिस</h5>
        <span style="font-size:11.5px; color:#64748b;">कुल रिकॉर्ड: ${lastFour.length} / 4</span>
      </div>
      ${rowsHtml}
      <div id="asurSelectedAttemptNote" style="font-size:12px; color:#475569; text-align:center; margin-top:4px;">
        किसी भी अटेम्प्ट पर क्लिक करके तुलना करें
      </div>
    `;

    resBox.appendChild(box);

    const cards = box.querySelectorAll('.asur-attempt-card');
    const note = box.querySelector('#asurSelectedAttemptNote');
    cards.forEach((card, idx) => {
      card.addEventListener('click', () => {
        cards.forEach(c => {
          c.style.borderColor = '#e2e8f0';
          c.style.background = '#ffffff';
        });
        card.style.borderColor = '#4f46e5';
        card.style.background = '#eef2ff';
        const it = lastFour[idx];
        note.innerHTML = `<b>${labels[idx]}</b> सिलेक्टेड: <b>${it.score}/${it.total}</b> (${it.pct}) — ${it.date} ${it.time}`;
      });
    });
  }

  let scoreSavedOnce = false;
  function captureFinalScore() {
    if (scoreSavedOnce) return;
    const resBox = document.getElementById('resultsContainer');
    if (!resBox || resBox.style.display !== 'block') return;
    const scoreLine = resBox.querySelector('.fs-4.fw-bold');
    const pctLine = resBox.querySelector('.final-score');
    if (!scoreLine || !pctLine) return;

    if (customTimerInterval) clearInterval(customTimerInterval);
    const badge = document.getElementById('asurLiveTimer');
    if (badge) badge.style.display = 'none';

    const parts = scoreLine.innerText.split('/').map(s => parseFloat(s.trim()));
    const now = new Date();
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    history.unshift({
      score: isNaN(parts[0]) ? 0 : parts[0],
      total: isNaN(parts[1]) ? 40 : parts[1],
      pct: pctLine.innerText.trim(),
      date: now.toLocaleDateString('en-IN'),
      time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    localStorage.removeItem(PROGRESS_KEY);
    scoreSavedOnce = true;

    // Show Last 4 Attempts Analysis on Result Screen
    renderFourAttemptsAnalysis(resBox, history);

    const reBtn = document.createElement('button');
    reBtn.className = 'btn btn-outline-success btn-lg ms-2';
    reBtn.innerHTML = '<i class="fas fa-redo me-2"></i>Re-attempt';
    reBtn.onclick = () => location.reload();
    document.getElementById('reviewBtn')?.parentElement?.appendChild(reBtn);
  }
})();