(function () {
  const STORAGE_KEY = 'study_hub_state_v1';

  const defaultState = {
    subjectId: 'financial-accounting',
    view: 'lectures', // 'lectures' | 'master-summary'
    lectureId: 'lec-1',
    completed: {},
    theme: 'light',
    penMode: true,
    masterFilter: 'all' // 'all' | 'critical' | 'tricks'
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      return { ...defaultState, ...JSON.parse(raw) };
    } catch (_) {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage failures
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = state.theme === 'dark' ? '☀️' : '🌙';
    const penBtn = document.getElementById('pen-mode-toggle');
    if (penBtn) {
      penBtn.classList.toggle('active-toggle', Boolean(state.penMode));
      penBtn.textContent = state.penMode ? '✍️ كراسة' : '📋 جدول عادي';
    }
  }

  function getSubjects() {
    return Array.isArray(window.STUDY_HUB_SUBJECTS) ? window.STUDY_HUB_SUBJECTS : [];
  }

  function getActiveSubjectMeta() {
    const subjects = getSubjects();
    return subjects.find((s) => s.id === state.subjectId) || subjects[0];
  }

  function getActiveSubjectData() {
    const meta = getActiveSubjectMeta();
    if (!meta || meta.status !== 'ready') return null;
    return (window.STUDY_HUB_DATA && window.STUDY_HUB_DATA[meta.id]) || null;
  }

  function renderHeader() {
    const meta = getActiveSubjectMeta();
    const data = getActiveSubjectData();
    const subtitleEl = document.getElementById('subject-subtitle');
    if (subtitleEl && meta) {
      subtitleEl.textContent = meta.lecturer ? `${meta.title} • ${meta.lecturer}` : meta.subtitle;
    }

    const nav = document.getElementById('subjects-nav');
    if (nav) {
      nav.innerHTML = getSubjects()
        .map((sub) => {
          const isActive = sub.id === state.subjectId;
          const badge = sub.status === 'ready' ? `${sub.lectureCount} محاضرات` : 'قريباً';
          return `
            <button
              type="button"
              class="subject-tab ${isActive ? 'active' : ''} ${sub.status !== 'ready' ? 'upcoming' : ''}"
              data-subject-id="${escapeHtml(sub.id)}"
            >
              <span>${escapeHtml(sub.title)}</span>
              <span class="subject-badge">${escapeHtml(badge)}</span>
            </button>
          `;
        })
        .join('');
    }

    const modeBar = document.getElementById('mode-bar');
    const modeMeta = document.getElementById('mode-meta');
    if (modeBar) modeBar.classList.toggle('hidden', !data);
    if (modeMeta && data) {
      modeMeta.textContent = `${data.lectures.length} محاضرات مرتبة منهجياً`;
    }

    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    });

    const progressText = document.getElementById('progress-text');
    const progressFill = document.getElementById('progress-fill');
    if (data && progressText && progressFill) {
      const doneSet = state.completed[meta.id] || [];
      const total = data.lectures.length;
      const doneCount = data.lectures.filter((l) => doneSet.includes(l.id)).length;
      const pct = total ? Math.round((doneCount / total) * 100) : 0;
      progressText.textContent = `${doneCount} / ${total}`;
      progressFill.style.width = `${pct}%`;
    } else if (progressText && progressFill) {
      progressText.textContent = '0 / 0';
      progressFill.style.width = '0%';
    }
  }

  function renderSidebar(data) {
    const workspace = document.getElementById('workspace');
    const sidebar = document.getElementById('sidebar');
    const listEl = document.getElementById('lecture-list');
    const showSidebar = Boolean(data && state.view === 'lectures');

    workspace.classList.toggle('full-width', !showSidebar);
    sidebar.classList.toggle('hidden', !showSidebar);

    if (!showSidebar) return;

    const doneSet = state.completed[state.subjectId] || [];
    listEl.innerHTML = data.lectures
      .map((lec) => {
        const isActive = lec.id === state.lectureId;
        const isDone = doneSet.includes(lec.id);
        return `
          <li>
            <button
              type="button"
              class="lecture-nav-item ${isActive ? 'active' : ''} ${isDone ? 'completed' : ''}"
              data-lecture-id="${escapeHtml(lec.id)}"
            >
              <span class="lecture-num">${isDone ? '✓' : lec.number}</span>
              <span>
                <span class="lecture-nav-title">${escapeHtml(lec.title)}</span>
                <span class="lecture-nav-source">${escapeHtml(lec.sourceFile)}</span>
              </span>
            </button>
          </li>
        `;
      })
      .join('');
  }

  function renderTableHtml(tbl) {
    if (tbl.type === 'journal') {
      const rowsHtml = (tbl.rows || [])
        .map((r) => {
          const cls = r.isTotal ? ' class="total-row"' : '';
          return `
            <tr${cls}>
              <td class="col-num debit-cell">${escapeHtml(r.debit ?? '')}</td>
              <td class="col-num credit-cell">${escapeHtml(r.credit ?? '')}</td>
              <td>${escapeHtml(r.account)}</td>
              <td class="col-num">${escapeHtml(r.date ?? '')}</td>
            </tr>
          `;
        })
        .join('');
      return `
        <div class="table-scroll">
          <table class="acc-table journal-table">
            <thead>
              <tr>
                <th class="col-num">مدين</th>
                <th class="col-num">دائن</th>
                <th>البيان</th>
                <th class="col-num">التاريخ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }

    if (tbl.type === 't-account') {
      const accountsHtml = (tbl.accounts || [])
        .map((acc) => {
          const debits = (acc.debit || [])
            .map(
              (item) => `
                <div class="t-entry ${item.isBalance ? 'balance-line' : ''}">
                  <span>${escapeHtml(item.label)}</span>
                  <span class="num">${escapeHtml(item.amount)}</span>
                </div>
              `
            )
            .join('');
          const credits = (acc.credit || [])
            .map(
              (item) => `
                <div class="t-entry ${item.isBalance ? 'balance-line' : ''}">
                  <span>${escapeHtml(item.label)}</span>
                  <span class="num">${escapeHtml(item.amount)}</span>
                </div>
              `
            )
            .join('');
          return `
            <div class="t-account-box">
              <div class="t-account-title">${escapeHtml(acc.title)}</div>
              <div class="t-account-sides">
                <div class="t-side debit">
                  <div class="t-side-head">منه (مدين)</div>
                  ${debits}
                </div>
                <div class="t-side credit">
                  <div class="t-side-head">له (دائن)</div>
                  ${credits}
                </div>
              </div>
            </div>
          `;
        })
        .join('');
      return `<div class="t-account-grid">${accountsHtml}</div>`;
    }

    const headersHtml = (tbl.headers || [])
      .map((h) => `<th>${escapeHtml(h)}</th>`)
      .join('');
    const rowsHtml = (tbl.rows || [])
      .map((row) => {
        const isTotal = Array.isArray(row) ? false : Boolean(row.isTotal);
        const cells = Array.isArray(row) ? row : row.cells || [];
        return `<tr${isTotal ? ' class="total-row"' : ''}>${cells
          .map((c) => `<td>${escapeHtml(c)}</td>`)
          .join('')}</tr>`;
      })
      .join('');

    return `
      <div class="table-scroll">
        <table class="acc-table">
          <thead><tr>${headersHtml}</tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function renderImportantList(items, lectureId) {
    return (items || [])
      .map((raw) => {
        const item = typeof raw === 'string' ? { text: raw } : raw;
        const hasSection = typeof item.targetSection === 'number';
        const hasTable = Boolean(item.targetTable);
        const label = item.targetLabel || 'انتقل للشرح';
        return `
          <li class="imp-item">
            <div class="imp-text">${item.text}</div>
            ${
              hasSection || hasTable
                ? `<div class="imp-actions">
                    ${
                      hasSection
                        ? `<button type="button" class="imp-jump-btn" data-jump-lec="${escapeHtml(lectureId)}" data-jump-sec="${item.targetSection}">↖ ${escapeHtml(label)}</button>`
                        : ''
                    }
                    ${
                      hasTable
                        ? `<button type="button" class="imp-jump-btn table-btn" data-jump-lec="${escapeHtml(lectureId)}" data-jump-tbl="${escapeHtml(item.targetTable)}">📊 الجدول</button>`
                        : ''
                    }
                  </div>`
                : ''
            }
          </li>
        `;
      })
      .join('');
  }

  function renderLectureView(data) {
    const main = document.getElementById('main-content');
    const idx = data.lectures.findIndex((l) => l.id === state.lectureId);
    const lec = idx >= 0 ? data.lectures[idx] : data.lectures[0];
    if (!lec) return;
    state.lectureId = lec.id;

    const doneSet = state.completed[state.subjectId] || [];
    const isDone = doneSet.includes(lec.id);
    const tableMap = new Map((lec.tables || []).map((t) => [t.id, t]));

    const sectionsHtml = (lec.sections || [])
      .map((sec, secIdx) => {
        const pointsHtml = (sec.points || [])
          .map((pt) => `<li>${pt}</li>`)
          .join('');
        const ruleHtml = sec.rule ? `<div class="rule-callout">${sec.rule}</div>` : '';
        const refsHtml = (sec.tableRefs || []).length
          ? `<div class="table-refs-row">
              ${sec.tableRefs
                .map((tid) => {
                  const t = tableMap.get(tid);
                  const label = t ? `استدلال: ${t.label}` : `عرض الجدول (${tid})`;
                  return `<button type="button" class="table-ref-pill" data-ref-table="${escapeHtml(tid)}">📊 ${escapeHtml(label)}</button>`;
                })
                .join('')}
            </div>`
          : '';
        return `
          <section class="content-section" id="sec-${escapeHtml(lec.id)}-${secIdx}">
            <h3>${escapeHtml(sec.title)}</h3>
            <ul class="point-list">${pointsHtml}</ul>
            ${ruleHtml}
            ${refsHtml}
          </section>
        `;
      })
      .join('');

    const penCls = state.penMode ? ' pen-paper' : '';
    const tablesHtml = (lec.tables || []).length
      ? `
        <div class="tables-block">
          <h3 class="tables-block-title">الجداول والقيود المحاسبية للمحاضرة</h3>
          ${lec.tables
            .map(
              (tbl) => `
                <article class="table-card${penCls}" id="tbl-${escapeHtml(tbl.id)}">
                  <div class="table-card-header">
                    <span class="table-card-label">${escapeHtml(tbl.label)}</span>
                    <span class="table-card-caption">${escapeHtml(tbl.caption || '')}</span>
                  </div>
                  ${renderTableHtml(tbl)}
                </article>
              `
            )
            .join('')}
        </div>
      `
      : '';

    const imp = lec.important || { critical: [], tricks: [], skip: [] };
    const importantHtml = `
      <section class="important-box">
        <h3>ما هو مهم في المحاضرة دي كلها (اضغط على أي نقطة للانتقال لشرحها)</h3>
        <div class="tier-block tier-critical">
          <div class="tier-title">🔴 أولاً: مهم جداً وأكيد في الامتحان</div>
          <ul class="imp-list">${renderImportantList(imp.critical, lec.id)}</ul>
        </div>
        <div class="tier-block tier-tricks">
          <div class="tier-title">🟡 ثانياً: تريكات الاختياري وصح/خطأ</div>
          <ul class="imp-list">${renderImportantList(imp.tricks, lec.id)}</ul>
        </div>
        <div class="tier-block tier-skip">
          <div class="tier-title">🟢 ثالثاً: قراءة سريعة / لا تضيع فيه وقت الحفظ</div>
          <ul class="imp-list">${renderImportantList(imp.skip, lec.id)}</ul>
        </div>
      </section>
    `;

    const quizHtml = (lec.quiz || []).length
      ? `
        <section class="quiz-box">
          <h3>اختبر نفسك سريعاً (اضغط على الإجابة الصحيحة)</h3>
          ${lec.quiz
            .map(
              (q, qi) => `
                <div class="quiz-item" data-quiz-idx="${qi}">
                  <p class="quiz-question">${qi + 1}. ${escapeHtml(q.question)}</p>
                  <div class="quiz-options">
                    ${q.options
                      .map(
                        (opt, oi) =>
                          `<button type="button" class="quiz-opt" data-opt-idx="${oi}" data-correct-idx="${q.answerIndex}">${escapeHtml(opt)}</button>`
                      )
                      .join('')}
                  </div>
                  <div class="quiz-explanation hidden">${escapeHtml(q.explanation)}</div>
                </div>
              `
            )
            .join('')}
        </section>
      `
      : '';

    const prevLec = idx > 0 ? data.lectures[idx - 1] : null;
    const nextLec = idx < data.lectures.length - 1 ? data.lectures[idx + 1] : null;

    main.innerHTML = `
      <header class="lecture-hero">
        <div class="lecture-hero-top">
          <span class="lecture-tag">المحاضرة ${lec.number} من ${data.lectures.length} • ${escapeHtml(lec.sourceFile)}</span>
          <button type="button" class="complete-btn ${isDone ? 'done' : ''}" id="toggle-complete-btn" data-lecture-id="${escapeHtml(lec.id)}">
            ${isDone ? '✓ تمت مذاكرتها' : 'تحديد كمذاكرة'}
          </button>
        </div>
        <h2 class="lecture-title">${escapeHtml(lec.title)}</h2>
        <p class="lecture-intro">${escapeHtml(lec.summaryIntro)}</p>
      </header>

      ${sectionsHtml}
      ${tablesHtml}
      ${importantHtml}
      ${quizHtml}

      <div class="lecture-footer-nav">
        <button type="button" class="nav-btn" ${prevLec ? `data-jump-lecture="${escapeHtml(prevLec.id)}"` : 'disabled'}>
          ← المحاضرة السابقة${prevLec ? `: ${escapeHtml(prevLec.title)}` : ''}
        </button>
        <button type="button" class="nav-btn primary" ${nextLec ? `data-jump-lecture="${escapeHtml(nextLec.id)}"` : 'disabled'}>
          المحاضرة التالية${nextLec ? `: ${escapeHtml(nextLec.title)}` : ''} →
        </button>
      </div>
    `;
  }

  function renderMasterSummaryView(data) {
    const main = document.getElementById('main-content');
    const ms = data.masterSummary || {};
    const f = state.masterFilter;
    const penCls = state.penMode ? ' pen-paper' : '';

    const coreTablesHtml = (ms.tables || [])
      .map(
        (tbl) => `
          <article class="table-card${penCls}" id="master-tbl-${escapeHtml(tbl.id)}">
            <div class="table-card-header">
              <span class="table-card-label">${escapeHtml(tbl.label)}</span>
              <span class="table-card-caption">${escapeHtml(tbl.caption || '')}</span>
            </div>
            ${renderTableHtml(tbl)}
          </article>
        `
      )
      .join('');

    const equationsHtml = (ms.equations || [])
      .map((eq) => `<li><strong>${escapeHtml(eq.name)}:</strong> <code>${escapeHtml(eq.formula)}</code> — ${escapeHtml(eq.note)}</li>`)
      .join('');

    const lecturesChecklistHtml = data.lectures
      .map((lec) => {
        const imp = lec.important || { critical: [], tricks: [] };
        const showCritical = f === 'all' || f === 'critical';
        const showTricks = f === 'all' || f === 'tricks';
        return `
          <section class="content-section">
            <h3>المحاضرة ${lec.number}: ${escapeHtml(lec.title)}</h3>
            ${
              showCritical && (imp.critical || []).length
                ? `<div class="tier-block tier-critical">
                    <div class="tier-title">🔴 أكيد في الامتحان</div>
                    <ul class="imp-list">${renderImportantList(imp.critical, lec.id)}</ul>
                  </div>`
                : ''
            }
            ${
              showTricks && (imp.tricks || []).length
                ? `<div class="tier-block tier-tricks">
                    <div class="tier-title">🟡 تريكات الاختياري وصح/خطأ</div>
                    <ul class="imp-list">${renderImportantList(imp.tricks, lec.id)}</ul>
                  </div>`
                : ''
            }
          </section>
        `;
      })
      .join('');

    main.innerHTML = `
      <header class="lecture-hero">
        <div class="lecture-hero-top">
          <span class="lecture-tag">ملخص ليلة الامتحان الشامل • ${data.lectures.length} محاضرات</span>
        </div>
        <h2 class="lecture-title">${escapeHtml(ms.title || 'الملخص الموحد لمادة المحاسبة المالية')}</h2>
        <p class="lecture-intro">${escapeHtml(ms.subtitle || 'جميع القواعد والمعادلات وقيود التسوية وأهم نقاط الامتحان في صفحة واحدة.')}</p>
      </header>

      <section class="content-section">
        <h3>أهم القوانين والمعادلات المحاسبية في المنهج</h3>
        <ul class="point-list">${equationsHtml}</ul>
      </section>

      ${coreTablesHtml}

      <div class="filter-bar">
        <button type="button" class="filter-chip ${f === 'all' ? 'active' : ''}" data-master-filter="all">عرض الكل (🔴 + 🟡)</button>
        <button type="button" class="filter-chip ${f === 'critical' ? 'active' : ''}" data-master-filter="critical">🔴 أكيد في الامتحان فقط</button>
        <button type="button" class="filter-chip ${f === 'tricks' ? 'active' : ''}" data-master-filter="tricks">🟡 تريكات الاختياري وصح/خطأ فقط</button>
      </div>

      ${lecturesChecklistHtml}
    `;
  }

  function renderUpcomingSubject(meta) {
    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="upcoming-card">
        <h2>${escapeHtml(meta.title)}</h2>
        <p>هذه المادة مجهزة في شريط التنقل وجاهزة لاستقبال المحاضرات الـ 12 الخاصة بها.</p>
        <p class="lecture-intro">لإضافة المادة: ارفع ملفات الـ PDF وسأقوم بتوليد ملف <code>${escapeHtml(meta.expectedFile)}</code> وتفعيله هنا تلقائياً بنفس نظام الجداول والتريكات وملخص ليلة الامتحان.</p>
      </div>
    `;
  }

  // Draw hand-drawn ballpoint-pen SVG borders with Rough.js
  function drawRoughTables() {
    const roughApi = window.rough || (typeof rough !== 'undefined' ? rough : null);
    if (!state.penMode || !roughApi || !document.createElementNS) return;

    const isDark = state.theme === 'dark';
    const penBlue = isDark ? '#93C5FD' : '#1B3B6F';
    const penRed = isDark ? '#FDA4AF' : '#B91C1C';

    document.querySelectorAll('.table-card.pen-paper .table-scroll').forEach((wrap) => {
      const table = wrap.querySelector('table.acc-table');
      if (!table) return;
      const oldSvg = wrap.querySelector('.rough-overlay');
      if (oldSvg) oldSvg.remove();

      const w = table.offsetWidth;
      const h = table.offsetHeight;
      if (!w || !h) return;

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'rough-overlay');
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      wrap.appendChild(svg);

      const rc = roughApi.svg(svg);
      const baseOpt = { stroke: penBlue, strokeWidth: 1.45, roughness: 1.25, bowing: 1.3 };

      // Outer sketchy border
      svg.appendChild(rc.rectangle(1, 1, w - 2, h - 2, { ...baseOpt, strokeWidth: 1.8 }));

      // Horizontal row lines
      const rows = table.querySelectorAll('tr');
      const wrapRect = wrap.getBoundingClientRect();
      rows.forEach((tr, ri) => {
        if (ri === rows.length - 1) return;
        const rect = tr.getBoundingClientRect();
        const y = rect.bottom - wrapRect.top;
        const isHeader = Boolean(tr.closest('thead'));
        const isBeforeTotal = rows[ri + 1] && rows[ri + 1].classList.contains('total-row');
        const lineOpt = isHeader || isBeforeTotal
          ? { stroke: penRed, strokeWidth: 1.9, roughness: 1.1, bowing: 1.1 }
          : { stroke: penBlue, strokeWidth: 1.1, roughness: 1.4, bowing: 1.2 };
        svg.appendChild(rc.line(2, y, w - 2, y, lineOpt));
        if (isHeader) {
          svg.appendChild(rc.line(2, y + 3, w - 2, y + 3, { stroke: penRed, strokeWidth: 1.0, roughness: 1.2 }));
        }
      });

      // Vertical column lines from first row cells
      const firstRow = rows[0];
      if (firstRow) {
        const cells = Array.from(firstRow.children);
        cells.forEach((cell, ci) => {
          if (ci === cells.length - 1) return;
          const rect = cell.getBoundingClientRect();
          const x = rect.left - wrapRect.left; // RTL: left edge separates to next column
          svg.appendChild(rc.line(x, 2, x, h - 2, { stroke: penBlue, strokeWidth: 1.2, roughness: 1.3, bowing: 1.1 }));
        });
      }
    });

    // Sketchy T-lines for T-accounts
    document.querySelectorAll('.table-card.pen-paper .t-account-box').forEach((box) => {
      const oldSvg = box.querySelector('.rough-overlay');
      if (oldSvg) oldSvg.remove();
      const title = box.querySelector('.t-account-title');
      const sides = box.querySelector('.t-account-sides');
      if (!title || !sides) return;

      const w = box.offsetWidth;
      const h = box.offsetHeight;
      if (!w || !h) return;

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'rough-overlay');
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      box.appendChild(svg);

      const rc = roughApi.svg(svg);
      const boxRect = box.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      const yTop = titleRect.bottom - boxRect.top;
      const xMid = w / 2;

      svg.appendChild(rc.rectangle(1, 1, w - 2, h - 2, { stroke: penBlue, strokeWidth: 1.2, roughness: 1.3 }));
      svg.appendChild(rc.line(8, yTop, w - 8, yTop, { stroke: penRed, strokeWidth: 2.2, roughness: 1.2, bowing: 1.1 }));
      svg.appendChild(rc.line(xMid, yTop, xMid, h - 8, { stroke: penRed, strokeWidth: 2.0, roughness: 1.2, bowing: 1.1 }));
    });
  }

  function renderAll() {
    applyTheme();
    const meta = getActiveSubjectMeta();
    const data = getActiveSubjectData();
    renderHeader();
    renderSidebar(data);

    if (!data) {
      renderUpcomingSubject(meta);
      return;
    }

    if (state.view === 'master-summary') {
      renderMasterSummaryView(data);
    } else {
      renderLectureView(data);
    }

    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(drawRoughTables);
    } else {
      drawRoughTables();
    }
  }

  function highlightElement(el, cls) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 2300);
  }

  function jumpToTable(tableId) {
    highlightElement(document.getElementById(`tbl-${tableId}`), 'table-highlight');
  }

  function jumpToSection(lectureId, secIndex, tableId) {
    if (state.view !== 'lectures' || state.lectureId !== lectureId) {
      state.view = 'lectures';
      state.lectureId = lectureId;
      saveState();
      renderAll();
    }
    if (tableId) {
      jumpToTable(tableId);
    } else {
      highlightElement(document.getElementById(`sec-${lectureId}-${secIndex}`), 'section-highlight');
    }
  }

  function buildSearchResults(query) {
    const data = getActiveSubjectData();
    const box = document.getElementById('search-results');
    if (!data || !query.trim()) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const q = query.trim().toLowerCase();
    const matches = [];

    data.lectures.forEach((lec) => {
      const impTexts = [
        ...(lec.important?.critical || []),
        ...(lec.important?.tricks || [])
      ].map((x) => (typeof x === 'string' ? x : x.text));

      const hay = [
        lec.title,
        lec.summaryIntro,
        ...(lec.sections || []).flatMap((s) => [s.title, ...(s.points || [])]),
        ...(lec.tables || []).map((t) => `${t.label} ${t.caption || ''}`),
        ...impTexts
      ]
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .toLowerCase();

      if (hay.includes(q)) {
        matches.push({
          lectureId: lec.id,
          title: `محاضرة ${lec.number}: ${lec.title}`,
          meta: lec.sourceFile
        });
      }
    });

    if (!matches.length) {
      box.innerHTML = `<div class="search-item"><span class="search-item-meta">لا توجد نتائج مطابقة داخل المادة الحالية</span></div>`;
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = matches
      .slice(0, 8)
      .map(
        (m) => `
          <button type="button" class="search-item" data-search-lecture="${escapeHtml(m.lectureId)}">
            <span class="search-item-title">${escapeHtml(m.title)}</span>
            <span class="search-item-meta">${escapeHtml(m.meta)}</span>
          </button>
        `
      )
      .join('');
    box.classList.remove('hidden');
  }

  function toggleSidebar(open) {
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('sidebar-backdrop').classList.toggle('hidden', !open);
  }

  // Event Delegation
  document.addEventListener('click', (e) => {
    const impJump = e.target.closest('[data-jump-lec]');
    if (impJump) {
      const lecId = impJump.dataset.jumpLec;
      const secIdx = impJump.dataset.jumpSec !== undefined ? Number(impJump.dataset.jumpSec) : null;
      const tblId = impJump.dataset.jumpTbl || null;
      jumpToSection(lecId, secIdx, tblId);
      return;
    }

    const subBtn = e.target.closest('[data-subject-id]');
    if (subBtn) {
      state.subjectId = subBtn.dataset.subjectId;
      saveState();
      renderAll();
      return;
    }

    const modeBtn = e.target.closest('[data-view]');
    if (modeBtn) {
      state.view = modeBtn.dataset.view;
      saveState();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const lecBtn = e.target.closest('[data-lecture-id], [data-jump-lecture], [data-search-lecture]');
    if (lecBtn && !lecBtn.matches('#toggle-complete-btn')) {
      const id = lecBtn.dataset.lectureId || lecBtn.dataset.jumpLecture || lecBtn.dataset.searchLecture;
      if (id) {
        state.view = 'lectures';
        state.lectureId = id;
        saveState();
        renderAll();
        toggleSidebar(false);
        document.getElementById('search-results').classList.add('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const completeBtn = e.target.closest('#toggle-complete-btn');
    if (completeBtn) {
      const lid = completeBtn.dataset.lectureId;
      const list = state.completed[state.subjectId] || [];
      if (list.includes(lid)) {
        state.completed[state.subjectId] = list.filter((x) => x !== lid);
      } else {
        state.completed[state.subjectId] = [...list, lid];
      }
      saveState();
      renderAll();
      return;
    }

    const refPill = e.target.closest('[data-ref-table]');
    if (refPill) {
      jumpToTable(refPill.dataset.refTable);
      return;
    }

    const filterChip = e.target.closest('[data-master-filter]');
    if (filterChip) {
      state.masterFilter = filterChip.dataset.masterFilter;
      saveState();
      renderAll();
      return;
    }

    const quizOpt = e.target.closest('.quiz-opt');
    if (quizOpt) {
      const item = quizOpt.closest('.quiz-item');
      const correctIdx = Number(quizOpt.dataset.correctIdx);
      const chosenIdx = Number(quizOpt.dataset.optIdx);
      item.querySelectorAll('.quiz-opt').forEach((btn, i) => {
        btn.classList.remove('correct', 'wrong');
        if (i === correctIdx) btn.classList.add('correct');
        else if (i === chosenIdx) btn.classList.add('wrong');
      });
      const exp = item.querySelector('.quiz-explanation');
      if (exp) exp.classList.remove('hidden');
      return;
    }

    if (!e.target.closest('.search-box')) {
      document.getElementById('search-results').classList.add('hidden');
    }
  });

  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
    drawRoughTables();
  });

  document.getElementById('pen-mode-toggle').addEventListener('click', () => {
    state.penMode = !state.penMode;
    saveState();
    renderAll();
  });

  document.getElementById('print-btn').addEventListener('click', () => {
    window.print();
  });

  document.getElementById('mobile-menu-btn').addEventListener('click', () => toggleSidebar(true));
  document.getElementById('close-sidebar-btn').addEventListener('click', () => toggleSidebar(false));
  document.getElementById('sidebar-backdrop').addEventListener('click', () => toggleSidebar(false));

  document.getElementById('global-search').addEventListener('input', (e) => {
    buildSearchResults(e.target.value);
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawRoughTables, 150);
  });

  renderAll();
})();
