(function () {
  'use strict';

  let DATA = window.SCORE_DATA;
  if (!DATA) {
    document.body.innerHTML = '<div style="padding:40px;text-align:center;font-family:Sarabun,sans-serif;color:#fff;">ไม่พบไฟล์ data.js กรุณารัน sync-data.ps1 เพื่อดึงข้อมูล</div>';
    return;
  }

  // Lesson-themed visual configs per unit (distinct vibrant colors & cute icons!)
  const UNIT_META = {
    5: {
      bannerClass: 'banner-unit-5',
      thClass: 'th-unit-5',
      emoji: '💧☁️',
      mascots: '🌈🌦️',
      itemIcons: { 'สอบ': '📝', 'สมุด': '📓', 'กลุ่ม': '🌦️', 'คู่': '🌊', 'เดี่ยว': '☔' }
    },
    6: {
      bannerClass: 'banner-unit-6',
      thClass: 'th-unit-6',
      emoji: '🌟🪐',
      mascots: '🌙🔭',
      itemIcons: { 'สอบ': '🔭', 'สมุด': '📓', 'กลุ่ม': '🚀', 'คู่': '🛸', 'เดี่ยว': '☄️' }
    },
    7: {
      bannerClass: 'banner-unit-7',
      thClass: 'th-unit-7',
      emoji: '🌿🦋',
      mascots: '🐸🌻',
      itemIcons: { 'สอบ': '🔬', 'สมุด': '📓', 'กลุ่ม': '🌳', 'คู่': '🐞', 'เดี่ยว': '🌻' }
    }
  };

  const LAST_STUDENT_STORAGE_KEY = 'sci_p5_last_student';

  // Worksheet PDFs mapped to assignment keys (files stored in ใบงาน/ folder)
  const WORKSHEETS = {
    u5_pair: { unit: 5, unitName: 'หน่วยที่ 5', label: 'คู่', title: 'ใบงานคู่ วัฏจักรน้ำ', file: 'ใบงานคู่น.5(วัฏจักรน้ำ).pdf' },
    u5_solo: { unit: 5, unitName: 'หน่วยที่ 5', label: 'เดี่ยว', title: 'ใบงานเดี่ยว หยาดน้ำฟ้า', file: 'ใบงานเดี่ยวน.5(หยาดน้ำฟ้า).pdf' },
    u6_solo: { unit: 6, unitName: 'หน่วยที่ 6', label: 'เดี่ยว', title: 'ใบงานเดี่ยว ดาวฤกษ์ ดาวเคราะห์', file: 'ใบงานเดี่ยวน.6(ดาวฤกษ์ ดาวเคราะห์).pdf' }
  };

  function getWorksheetUrl(ws) {
    if (!ws || !ws.file) return '#';
    const rel = encodeURI(`ใบงาน/${ws.file}`);
    if (window.location.hostname && window.location.hostname.endsWith('vercel.app')) {
      return `https://nattapongchaiy-cpu.github.io/sci-p5-scores/${rel}`;
    }
    return rel;
  }

  // App state
  const state = {
    mode: 'student',
    selectedStudentKey: null,
    studentClassFilter: 'all',
    teacherClass: '501',
    teacherSearch: '',
    teacherUnit: 'all',
    teacherStatus: 'all',
    teacherMissingItem: 'all',
    teacherSort: { key: 'no', dir: 'asc' },
    teacherViewMode: window.innerWidth < 768 ? 'cards' : 'table',
    activeAssignmentsByClass: {}
  };

  // DOM refs
  const els = {
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingTitle: document.getElementById('loadingTitle'),
    loadingSubtitle: document.getElementById('loadingSubtitle'),

    appSubtitle: document.getElementById('appSubtitle'),
    updatedAtBadge: document.getElementById('updatedAtBadge'),
    btnOpenSheet: document.getElementById('btnOpenSheet'),
    btnLiveSync: document.getElementById('btnLiveSync'),

    modeTabs: document.querySelectorAll('.mode-tab'),
    studentMode: document.getElementById('studentMode'),
    teacherMode: document.getElementById('teacherMode'),

    studentSearchInput: document.getElementById('studentSearchInput'),
    btnClearStudentSearch: document.getElementById('btnClearStudentSearch'),
    studentClassFilter: document.getElementById('studentClassFilter'),
    studentSuggestions: document.getElementById('studentSuggestions'),
    studentClassRoster: document.getElementById('studentClassRoster'),
    studentReportContainer: document.getElementById('studentReportContainer'),
    worksheetLibraryContainer: document.getElementById('worksheetLibraryContainer'),
    quickClassPills: document.getElementById('quickClassPills'),

    teacherClassPills: document.getElementById('teacherClassPills'),
    teacherKpis: document.getElementById('teacherKpis'),
    teacherMissingSummaryBox: document.getElementById('teacherMissingSummaryBox'),
    teacherMissingChips: document.getElementById('teacherMissingChips'),
    btnResetMissingChip: document.getElementById('btnResetMissingChip'),
    teacherSearchInput: document.getElementById('teacherSearchInput'),
    teacherUnitFilter: document.getElementById('teacherUnitFilter'),
    teacherStatusFilter: document.getElementById('teacherStatusFilter'),
    teacherMissingItemFilter: document.getElementById('teacherMissingItemFilter'),
    teacherTableMeta: document.getElementById('teacherTableMeta'),
    btnToggleTeacherView: document.getElementById('btnToggleTeacherView'),
    teacherTableWrapper: document.getElementById('teacherTableWrapper'),
    teacherTableHead: document.getElementById('teacherTableHead'),
    teacherTableBody: document.getElementById('teacherTableBody'),
    teacherCardGrid: document.getElementById('teacherCardGrid'),
    btnCopyMissingList: document.getElementById('btnCopyMissingList'),
    btnExportCsv: document.getElementById('btnExportCsv'),

    studentModal: document.getElementById('studentModal'),
    studentModalBody: document.getElementById('studentModalBody'),
    btnCloseModal: document.getElementById('btnCloseModal')
  };

  // Loading Overlay helpers
  function showLoading(title = 'กำลังโหลดข้อมูล...', subtitle = 'โปรดรอสักครู่ ระบบกำลังเตรียมข้อมูลวิทยาศาสตร์ ป.5 ✨') {
    if (!els.loadingOverlay) return;
    if (els.loadingTitle) els.loadingTitle.textContent = title;
    if (els.loadingSubtitle) els.loadingSubtitle.textContent = subtitle;
    els.loadingOverlay.classList.remove('is-hidden');
  }

  function hideLoading() {
    if (!els.loadingOverlay) return;
    els.loadingOverlay.classList.add('is-hidden');
  }

  // SweetAlert2 helpers (with graceful fallback if CDN offline)
  function notifyToast(icon, title, text = '') {
    if (window.Swal) {
      window.Swal.fire({
        toast: true,
        position: 'top-end',
        icon,
        title,
        text: text || undefined,
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true
      });
    } else {
      alert(text ? `${title}\n${text}` : title);
    }
  }

  function notifyDialog(icon, title, text) {
    if (window.Swal) {
      window.Swal.fire({
        icon,
        title,
        text,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#4f46e5'
      });
    } else {
      alert(`${title}\n${text}`);
    }
  }

  // General helpers
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatThaiDateTime(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoStr;
    }
  }

  function studentKey(s) {
    return `${s.classId}__${s.studentId}__${s.no}`;
  }

  function hasScore(val) {
    return val !== null && val !== undefined && String(val).trim() !== '';
  }

  function hasMaxScore(a) {
    return a.maxScore !== null && a.maxScore !== undefined && a.maxScore !== '';
  }

  // Detect which assignments have started (at least 1 student has a score) per class
  function computeActiveAssignments() {
    const map = {};
    DATA.classes.forEach(c => {
      const classStudents = DATA.students.filter(s => s.classId === c.id);
      const activeSet = new Set();
      DATA.assignments.forEach(a => {
        if (classStudents.some(s => hasScore(s.scores[a.key]))) {
          activeSet.add(a.key);
        }
      });
      map[c.id] = activeSet;
    });
    state.activeAssignmentsByClass = map;
  }

  function getStudentStats(student) {
    const activeSet = state.activeAssignmentsByClass[student.classId] || new Set();
    let submitted = 0;
    let missing = 0;
    let totalScore = 0;
    let activeMaxScore = 0;
    let definedMaxScore = 0;
    const missingItems = [];

    DATA.assignments.forEach(a => {
      const val = student.scores[a.key];
      const isActive = activeSet.has(a.key);
      const maxVal = hasMaxScore(a) ? Number(a.maxScore) : null;
      if (maxVal !== null) {
        definedMaxScore += maxVal;
        if (isActive) activeMaxScore += maxVal;
      }
      if (hasScore(val)) {
        submitted++;
        const num = Number(val);
        if (!Number.isNaN(num)) totalScore += num;
      } else if (isActive) {
        missing++;
        missingItems.push(a);
      }
    });

    const activeTotal = activeSet.size;
    const pct = activeTotal > 0 ? Math.min(100, Math.round((submitted / activeTotal) * 100)) : 100;
    const scorePct = activeMaxScore > 0 ? Math.min(100, Math.round((totalScore / activeMaxScore) * 100)) : 0;
    return { submitted, missing, activeTotal, totalScore, activeMaxScore, definedMaxScore, pct, scorePct, missingItems, activeSet };
  }

  function getGradeLevelInfo(scorePct, activeMaxScore) {
    if (activeMaxScore <= 0) {
      return { label: 'รอเริ่มเก็บคะแนน', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200', barClass: 'from-slate-300 to-slate-400' };
    }
    if (scorePct >= 80) {
      return { label: '🌟 ดีเยี่ยม (ระดับ 4)', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300', barClass: 'from-emerald-400 via-teal-500 to-sky-500' };
    }
    if (scorePct >= 70) {
      return { label: '👍 ดี (ระดับ 3)', badgeClass: 'bg-sky-100 text-sky-800 border-sky-300', barClass: 'from-sky-400 to-indigo-500' };
    }
    if (scorePct >= 60) {
      return { label: '📘 ปานกลาง (ระดับ 2)', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300', barClass: 'from-indigo-400 to-purple-500' };
    }
    if (scorePct >= 50) {
      return { label: '💪 พอใช้ (ระดับ 1)', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300', barClass: 'from-amber-400 to-orange-500' };
    }
    return { label: '📌 ควรเร่งส่งงานเพิ่มเติม', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300', barClass: 'from-rose-400 to-orange-500' };
  }

  // Render Header & Static Controls
  function initHeader() {
    els.appSubtitle.textContent = `🧪 ${DATA.title || 'วิชาวิทยาศาสตร์ ป.5 (ภาคเรียนที่ 2/2569)'} • 💧 แหล่งน้ำ 🌟 ดาวบนท้องฟ้า 🌿 สิ่งมีชีวิต`;
    els.updatedAtBadge.textContent = `🕒 อัปเดตล่าสุด: ${formatThaiDateTime(DATA.updatedAt)}`;
    els.btnOpenSheet.href = DATA.spreadsheetUrl || '#';
  }

  function initClassSelectors() {
    els.studentClassFilter.innerHTML = '<option value="all">🏫 ทุกห้อง (ป.5/1 - ป.5/7)</option>';
    DATA.classes.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `ห้อง ${c.label} (${c.id})`;
      els.studentClassFilter.appendChild(opt);
    });

    renderQuickClassPills();
    renderTeacherClassPills();
    renderMissingItemFilter();
  }

  function renderQuickClassPills() {
    if (!els.quickClassPills) return;
    const roomEmojis = ['🚀', '🛸', '🌟', '🪐', '🌈', '🦋', '🌿'];
    els.quickClassPills.innerHTML = DATA.classes.map((c, idx) =>
      `<button type="button" class="class-pill" data-quick-class="${c.id}">${roomEmojis[idx % roomEmojis.length]} ${escapeHtml(c.label)}</button>`
    ).join('');
    els.quickClassPills.querySelectorAll('[data-quick-class]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.studentClassFilter = btn.dataset.quickClass;
        els.studentClassFilter.value = state.studentClassFilter;
        renderStudentClassRoster();
      });
    });
  }

  function renderStudentClassRoster() {
    if (!els.studentClassRoster) return;
    if (state.studentClassFilter === 'all') {
      els.studentClassRoster.classList.add('hidden');
      els.studentClassRoster.innerHTML = '';
      return;
    }

    const clsObj = DATA.classes.find(c => c.id === state.studentClassFilter);
    const classStudents = DATA.students
      .filter(s => s.classId === state.studentClassFilter)
      .sort((a, b) => a.no - b.no);

    const buttonsHtml = classStudents.map(s => {
      const st = getStudentStats(s);
      const badge = st.activeTotal === 0
        ? ''
        : st.missing === 0
          ? '<span class="status-pill status-submitted text-[11px]">ครบ</span>'
          : `<span class="status-pill status-missing text-[11px]">ค้าง ${st.missing}</span>`;
      return `
        <button type="button" class="roster-btn" data-roster-key="${escapeHtml(studentKey(s))}">
          <span class="flex items-center gap-2 min-w-0">
            <span class="roster-no">${s.no}</span>
            <span class="font-bold text-sm truncate">${escapeHtml(s.name)}</span>
          </span>
          ${badge}
        </button>
      `;
    }).join('');

    els.studentClassRoster.innerHTML = `
      <div class="glass-card sheen-card p-4 sm:p-5 no-print">
        <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div class="font-extrabold text-indigo-950 flex items-center gap-2">
            <span>📋</span>
            <span>รายชื่อนักเรียนห้อง ${escapeHtml(clsObj ? clsObj.label : state.studentClassFilter)} (แตะเพื่อดูคะแนน)</span>
          </div>
          <button type="button" class="text-xs font-bold text-slate-500 hover:text-indigo-700 cursor-pointer" id="btnCloseRoster">✕ ปิดรายชื่อ</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${buttonsHtml}
        </div>
      </div>
    `;
    els.studentClassRoster.classList.remove('hidden');

    const closeBtn = document.getElementById('btnCloseRoster');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        els.studentClassRoster.classList.add('hidden');
      });
    }

    els.studentClassRoster.querySelectorAll('[data-roster-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = DATA.students.find(s => studentKey(s) === btn.dataset.rosterKey);
        if (found) selectStudent(found);
      });
    });
  }

  function renderTeacherClassPills() {
    const counts = {};
    DATA.students.forEach(s => { counts[s.classId] = (counts[s.classId] || 0) + 1; });

    const allHtml = `<button type="button" class="class-pill ${state.teacherClass === 'all' ? 'active' : ''}" data-class="all">🏫 ทุกห้อง <span class="pill-count">(${DATA.students.length})</span></button>`;
    const classHtml = DATA.classes.map(c =>
      `<button type="button" class="class-pill ${state.teacherClass === c.id ? 'active' : ''}" data-class="${c.id}">${escapeHtml(c.label)} <span class="pill-count">(${counts[c.id] || 0})</span></button>`
    ).join('');

    els.teacherClassPills.innerHTML = allHtml + classHtml;
    els.teacherClassPills.querySelectorAll('.class-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.teacherClass = btn.dataset.class;
        state.teacherMissingItem = 'all';
        renderTeacherClassPills();
        renderMissingItemFilter();
        renderTeacherView();
      });
    });
  }

  function renderMissingItemFilter() {
    let html = '<option value="all">📝 ชิ้นงานที่ค้าง: ทุกชิ้น</option>';
    DATA.assignments.forEach(a => {
      const isActive = state.teacherClass === 'all'
        ? DATA.classes.some(c => state.activeAssignmentsByClass[c.id]?.has(a.key))
        : state.activeAssignmentsByClass[state.teacherClass]?.has(a.key);
      if (isActive) {
        const uEmoji = UNIT_META[a.unit]?.emoji?.slice(0, 2) || '📌';
        html += `<option value="${a.key}">${uEmoji} ค้างส่ง: ${escapeHtml(a.unitName)} - ${escapeHtml(a.label)}</option>`;
      }
    });
    els.teacherMissingItemFilter.innerHTML = html;
    els.teacherMissingItemFilter.value = state.teacherMissingItem;
  }

  // ===== STUDENT MODE =====
  function renderStudentSuggestions() {
    const q = els.studentSearchInput.value.trim().toLowerCase();
    els.btnClearStudentSearch.classList.toggle('hidden', !q);

    const shouldShow = q.length > 0 || state.studentClassFilter !== 'all';
    if (!shouldShow) {
      els.studentSuggestions.classList.add('hidden');
      return;
    }

    const matches = DATA.students.filter(s => {
      if (state.studentClassFilter !== 'all' && s.classId !== state.studentClassFilter) return false;
      if (!q) return true;
      return (
        s.studentId.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        String(s.no) === q
      );
    }).slice(0, 50);

    if (matches.length === 0) {
      els.studentSuggestions.innerHTML = '<div class="suggestion-item"><span class="text-sm text-slate-500">😢 ไม่พบรายชื่อนักเรียนที่ตรงกับคำค้นหา</span></div>';
      els.studentSuggestions.classList.remove('hidden');
      return;
    }

    els.studentSuggestions.innerHTML = matches.map(s => {
      const st = getStudentStats(s);
      const badge = st.activeTotal === 0
        ? '<span class="status-pill status-upcoming">ยังไม่มีงาน</span>'
        : st.missing === 0
          ? '<span class="status-pill status-submitted">✅ ส่งครบแล้ว</span>'
          : `<span class="status-pill status-missing">⚠️ ค้างส่ง ${st.missing} ชิ้น</span>`;
      const avatar = s.gender === 'ญ' ? '👧' : '👦';
      return `
        <div class="suggestion-item" role="option" data-key="${escapeHtml(studentKey(s))}">
          <div class="flex items-center gap-2.5 flex-wrap">
            <span class="text-lg">${avatar}</span>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">${escapeHtml(s.classLabel)}</span>
            <span class="font-bold text-slate-800">${escapeHtml(s.name)}</span>
            <span class="text-xs sm:text-sm text-slate-500">เลขที่ ${s.no} • รหัส ${escapeHtml(s.studentId)}</span>
          </div>
          <div>${badge}</div>
        </div>
      `;
    }).join('');

    els.studentSuggestions.classList.remove('hidden');
    els.studentSuggestions.querySelectorAll('.suggestion-item[data-key]').forEach(item => {
      item.addEventListener('click', () => {
        const found = DATA.students.find(s => studentKey(s) === item.dataset.key);
        if (found) {
          selectStudent(found);
          els.studentSuggestions.classList.add('hidden');
        }
      });
    });
  }

  function buildStudentReportHtml(student, isModal = false) {
    const st = getStudentStats(student);
    const gradeInfo = getGradeLevelInfo(st.scorePct, st.activeMaxScore);
    const units = [5, 6, 7];
    const avatar = student.gender === 'ญ' ? '👧✨' : '👦🚀';

    const missingChecklistHtml = st.activeTotal === 0
      ? `<div class="rounded-2xl p-4 bg-sky-50 border border-sky-200 text-sky-900 flex items-start gap-3">
           <span class="text-xl">ℹ️</span>
           <div class="text-sm sm:text-base">ห้อง ${escapeHtml(student.classLabel)} ยังไม่มีการบันทึกคะแนนในระบบ</div>
         </div>`
      : st.missing > 0
        ? `<div class="missing-checklist-card">
            <div class="flex items-center justify-between gap-2 flex-wrap mb-2.5">
              <div class="font-extrabold text-rose-900 flex items-center gap-2 text-base">
                <span>🚨</span>
                <span>เช็กลิสต์งานที่ต้องรีบส่ง (${st.missing} ชิ้น)</span>
              </div>
              <span class="text-xs font-bold text-rose-700 bg-white/80 px-2.5 py-1 rounded-full border border-rose-200">
                รีบส่งให้ครบนะ!
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              ${st.missingItems.map(a => {
                const icon = UNIT_META[a.unit]?.itemIcons?.[a.label] || '📌';
                const ws = WORKSHEETS[a.key];
                const wsBtn = ws
                  ? `<a href="${escapeHtml(getWorksheetUrl(ws))}" target="_blank" rel="noopener noreferrer" class="ws-inline-btn" title="${escapeHtml(ws.title)}">📄 เปิดใบงาน</a>`
                  : '';
                return `<span class="missing-task-pill"><span>${icon}</span><span>${escapeHtml(a.unitName)}: ${escapeHtml(a.label)}</span>${wsBtn}</span>`;
              }).join('')}
            </div>
          </div>`
        : `<div class="rounded-2xl p-4 bg-emerald-50 border-2 border-emerald-200 text-emerald-900 flex items-start gap-3 shadow-sm">
            <span class="text-xl">🎉</span>
            <div class="text-sm sm:text-base"><strong class="font-extrabold">ยอดเยี่ยมมาก!</strong> ส่งงานครบทุกชิ้นที่เปิดรับแล้วในห้อง ${escapeHtml(student.classLabel)} 🌟</div>
          </div>`;

    const unitsHtml = units.map(u => {
      const items = DATA.assignments.filter(a => a.unit === u);
      const meta = UNIT_META[u] || { bannerClass: 'banner-search', emoji: '📘', mascots: '✨', itemIcons: {} };
      let unitSum = 0;
      let unitMaxSum = 0;
      let unitHasAny = false;
      let unitHasMax = false;

      const itemsHtml = items.map(a => {
        const val = student.scores[a.key];
        const isActive = st.activeSet.has(a.key);
        const maxVal = hasMaxScore(a) ? Number(a.maxScore) : null;
        if (maxVal !== null) {
          unitMaxSum += maxVal;
          unitHasMax = true;
        }
        const icon = meta.itemIcons[a.label] || '📌';
        const maxTag = maxVal !== null ? `<span class="text-xs font-semibold text-slate-400">(เต็ม ${maxVal})</span>` : '';
        const ws = WORKSHEETS[a.key];
        const wsLink = ws
          ? `<a href="${escapeHtml(getWorksheetUrl(ws))}" target="_blank" rel="noopener noreferrer" class="ws-inline-btn no-print" title="${escapeHtml(ws.title)}">📄 ใบงาน</a>`
          : '';

        if (hasScore(val)) {
          unitHasAny = true;
          const num = Number(val);
          if (!Number.isNaN(num)) unitSum += num;
          const scoreDisplay = maxVal !== null ? `${escapeHtml(val)} / ${maxVal}` : escapeHtml(val);
          return `
            <div class="unit-item">
              <span class="font-bold text-slate-700 flex items-center gap-1.5 flex-wrap">
                <span>${icon}</span>
                <span>${escapeHtml(a.label)}</span>
                ${maxTag}
                ${wsLink}
              </span>
              <div class="flex items-center gap-2">
                <span class="status-pill status-submitted text-xs">✅ ส่งแล้ว</span>
                <span class="status-pill status-submitted min-w-[60px]">${scoreDisplay}</span>
              </div>
            </div>
          `;
        } else if (isActive) {
          const scoreDisplay = maxVal !== null ? `- / ${maxVal}` : '-';
          return `
            <div class="unit-item">
              <span class="font-bold text-slate-700 flex items-center gap-1.5 flex-wrap">
                <span>${icon}</span>
                <span>${escapeHtml(a.label)}</span>
                ${maxTag}
                ${wsLink}
              </span>
              <div class="flex items-center gap-2">
                <span class="status-pill status-missing text-xs">❌ ค้างส่ง</span>
                <span class="status-pill status-missing min-w-[60px]">${scoreDisplay}</span>
              </div>
            </div>
          `;
        } else {
          const scoreDisplay = maxVal !== null ? `เต็ม ${maxVal}` : '-';
          return `
            <div class="unit-item">
              <span class="font-semibold text-slate-600 flex items-center gap-1.5 flex-wrap">
                <span>${icon}</span>
                <span>${escapeHtml(a.label)}</span>
                ${maxTag}
                ${wsLink}
              </span>
              <div class="flex items-center gap-2">
                <span class="status-pill status-upcoming text-xs">⏳ ยังไม่เริ่ม</span>
                <span class="status-pill status-upcoming min-w-[60px]">${scoreDisplay}</span>
              </div>
            </div>
          `;
        }
      }).join('');

      const unitSumLabel = unitHasMax
        ? `รวม ${unitHasAny ? unitSum : 0} / ${unitMaxSum} คะแนน`
        : (unitHasAny ? `รวม ${unitSum} คะแนน` : 'ยังไม่กำหนดคะแนนเต็ม');
      const unitTitle = items[0]?.unitTitle ? ` ${items[0].unitTitle}` : '';

      return `
        <div class="unit-card sheen-card">
          <div class="topic-banner ${meta.bannerClass} px-4 py-3.5 text-white">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="font-extrabold text-base flex items-center gap-2">
                <span class="text-xl">${meta.emoji}</span>
                <span>หน่วยที่ ${u}${escapeHtml(unitTitle)}</span>
              </div>
              <span class="text-xs font-bold bg-white/25 backdrop-blur-sm px-3 py-1 rounded-full">
                ${unitSumLabel}
              </span>
            </div>
          </div>
          <div class="py-1">${itemsHtml}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="glass-card overflow-hidden">
        <!-- Colorful Student Identity Banner with Mirror Sheen -->
        <div class="topic-banner banner-student-profile sheen-card px-5 sm:px-6 py-5 text-white">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-16 h-16 rounded-2xl bg-white/25 backdrop-blur-md flex items-center justify-center text-3xl shadow-inner shrink-0">
                ${avatar}
              </div>
              <div>
                <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">${escapeHtml(student.name)}</h2>
                <div class="flex items-center gap-2 flex-wrap mt-1.5">
                  <span class="px-3 py-0.5 rounded-full text-xs sm:text-sm font-bold bg-white text-indigo-900 shadow-sm">🏫 ห้อง ${escapeHtml(student.classLabel)}</span>
                  <span class="px-3 py-0.5 rounded-full text-xs sm:text-sm font-bold bg-white/25 text-white">🔢 เลขที่ ${student.no}</span>
                  <span class="px-3 py-0.5 rounded-full text-xs sm:text-sm font-bold bg-white/25 text-white">🪪 รหัส ${escapeHtml(student.studentId)}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap no-print">
              <button type="button" class="soft-btn soft-btn-white btn-share-student" title="คัดลอกลิงก์ตรงของนักเรียนคนนี้">🔗 แชร์ลิงก์เฉพาะคนนี้</button>
              <button type="button" class="soft-btn soft-btn-white btn-copy-student">📋 คัดลอกสรุป (LINE)</button>
              ${isModal ? '' : '<button type="button" class="soft-btn soft-btn-print btn-print-report">🖨️ พิมพ์ / บันทึก PDF</button>'}
            </div>
          </div>
        </div>

        <div class="p-5 sm:p-6 space-y-5">
          <!-- Urgent Missing Checklist Card pinned at top -->
          ${missingChecklistHtml}

          <!-- KPI Row -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="kpi-box sheen-card">
              <div class="kpi-accent-bar kpi-bar-emerald"></div>
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-slate-500">ส่งงานแล้ว</span>
                <span class="text-2xl">✅</span>
              </div>
              <div class="text-3xl font-extrabold text-emerald-600 mt-1">${st.submitted} / ${st.activeTotal}</div>
              <div class="text-xs text-slate-500 mt-1">จากงานที่เปิดกรอกคะแนนแล้ว</div>
            </div>

            <div class="kpi-box sheen-card">
              <div class="kpi-accent-bar ${st.missing > 0 ? 'kpi-bar-rose' : 'kpi-bar-emerald'}"></div>
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-slate-500">งานค้างส่ง</span>
                <span class="text-2xl">${st.missing > 0 ? '📌' : '🏆'}</span>
              </div>
              <div class="text-3xl font-extrabold ${st.missing > 0 ? 'text-rose-600' : 'text-emerald-600'} mt-1">${st.missing} ชิ้น</div>
              <div class="text-xs text-slate-500 mt-1">${st.missing > 0 ? 'ควรติดตามส่งงานให้ครบ' : 'ส่งครบเรียบร้อย เก่งมาก!'}</div>
            </div>

            <div class="kpi-box sheen-card">
              <div class="kpi-accent-bar kpi-bar-violet"></div>
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-slate-500">คะแนนรวมปัจจุบัน</span>
                <span class="text-2xl">⭐</span>
              </div>
              <div class="text-3xl font-extrabold text-indigo-700 mt-1">${st.totalScore}${st.activeMaxScore > 0 ? ` / ${st.activeMaxScore}` : ''}</div>
              <div class="text-xs text-slate-500 mt-1">${st.definedMaxScore > 0 ? `คะแนนเต็มทั้งเทอม ${st.definedMaxScore} คะแนน` : 'รวมทุกหน่วยที่ตรวจแล้ว'}</div>
            </div>
          </div>

          <!-- Progress & Score % Bars -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/80">
              <div class="flex justify-between items-center text-sm font-bold text-slate-700 mb-2">
                <span>🚀 ความคืบหน้าการส่งงาน</span>
                <span class="text-indigo-700">${st.submitted}/${st.activeTotal} ชิ้น (${st.pct}%)</span>
              </div>
              <div class="h-3.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-500 to-sky-500 transition-all duration-500" style="width: ${st.pct}%"></div>
              </div>
            </div>

            <div class="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/80">
              <div class="flex justify-between items-center gap-2 flex-wrap text-sm font-bold text-slate-700 mb-2">
                <span>🎯 คะแนนที่ได้เทียบคะแนนเต็ม</span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="text-indigo-700">${st.totalScore}${st.activeMaxScore > 0 ? `/${st.activeMaxScore} (${st.scorePct}%)` : ''}</span>
                  <span class="px-2 py-0.5 rounded-full text-xs font-bold border ${gradeInfo.badgeClass}">${gradeInfo.label}</span>
                </span>
              </div>
              <div class="h-3.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r ${gradeInfo.barClass} transition-all duration-500" style="width: ${st.activeMaxScore > 0 ? st.scorePct : 0}%"></div>
              </div>
            </div>
          </div>

          <!-- Unit Cards Grid -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
            ${unitsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function buildStudentShareUrl(student) {
    const base = window.location.origin && window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : window.location.href.split('?')[0];
    const idParam = student.studentId || `${student.classId}-${student.no}`;
    return `${base}?id=${encodeURIComponent(idParam)}`;
  }

  function bindReportCardActions(container, student) {
    const shareBtn = container.querySelector('.btn-share-student');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        const url = buildStudentShareUrl(student);
        copyToClipboard(url, 'คัดลอกลิงก์เฉพาะคนนี้แล้ว!', `${student.name} — เปิดปุ๊บเจอหน้าคะแนนทันที`);
      });
    }

    const copyBtn = container.querySelector('.btn-copy-student');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const st = getStudentStats(student);
        const lines = [
          `📋 สรุปการส่งงานวิชาวิทยาศาสตร์ ป.5 (เทอม 2/2569)`,
          `ชื่อ: ${student.name} (${student.classLabel} เลขที่ ${student.no})`,
          `รหัสประจำตัว: ${student.studentId}`,
          `ส่งแล้ว: ${st.submitted}/${st.activeTotal} ชิ้น | คะแนนรวม: ${st.totalScore}${st.activeMaxScore > 0 ? `/${st.activeMaxScore}` : ''} คะแนน`
        ];
        if (st.missing > 0) {
          lines.push(`⚠️ ค้างส่ง (${st.missing} ชิ้น): ${st.missingItems.map(a => `${a.unitName}-${a.label}`).join(', ')}`);
        } else {
          lines.push(`✅ ส่งงานครบทุกชิ้นที่เปิดรับแล้ว`);
        }
        copyToClipboard(lines.join('\n'), 'คัดลอกสรุปคะแนนแล้ว!', 'พร้อมนำไปวางส่งในกลุ่ม LINE ได้เลยครับ');
      });
    }

    const printBtn = container.querySelector('.btn-print-report');
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }
  }

  function selectStudent(student, savePreference = true) {
    state.selectedStudentKey = studentKey(student);
    els.studentSearchInput.value = `${student.studentId} ${student.name}`;
    els.btnClearStudentSearch.classList.remove('hidden');
    if (els.studentClassRoster) els.studentClassRoster.classList.add('hidden');
    els.studentReportContainer.innerHTML = buildStudentReportHtml(student, false);
    bindReportCardActions(els.studentReportContainer, student);

    if (savePreference) {
      try {
        localStorage.setItem(LAST_STUDENT_STORAGE_KEY, state.selectedStudentKey);
      } catch {}
      if (window.location.protocol !== 'file:' && window.history && window.history.replaceState) {
        const nextUrl = `?id=${encodeURIComponent(student.studentId || `${student.classId}-${student.no}`)}`;
        window.history.replaceState(null, '', nextUrl);
      }
    }
  }

  function resolveInitialStudent() {
    if (!DATA.students || DATA.students.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const idQuery = (params.get('id') || '').trim();

    let found = null;
    if (idQuery) {
      found = DATA.students.find(s =>
        s.studentId === idQuery || `${s.classId}-${s.no}` === idQuery
      );
    }

    if (!found) {
      let savedKey = null;
      try { savedKey = localStorage.getItem(LAST_STUDENT_STORAGE_KEY); } catch {}
      if (savedKey) {
        found = DATA.students.find(s => studentKey(s) === savedKey);
      }
    }

    if (found) {
      selectStudent(found, false);
    }
  }

  // ===== TEACHER MODE =====
  function getFilteredTeacherStudents() {
    const q = state.teacherSearch.trim().toLowerCase();
    return DATA.students.filter(s => {
      if (state.teacherClass !== 'all' && s.classId !== state.teacherClass) return false;
      if (q) {
        const match = s.name.toLowerCase().includes(q) || s.studentId.toLowerCase().includes(q) || String(s.no) === q;
        if (!match) return false;
      }
      const st = getStudentStats(s);
      if (state.teacherStatus === 'missing' && st.missing === 0) return false;
      if (state.teacherStatus === 'complete' && (st.missing > 0 || st.activeTotal === 0)) return false;
      if (state.teacherStatus === 'none' && st.submitted > 0) return false;

      if (state.teacherMissingItem !== 'all') {
        const activeSet = state.activeAssignmentsByClass[s.classId] || new Set();
        if (!activeSet.has(state.teacherMissingItem) || hasScore(s.scores[state.teacherMissingItem])) {
          return false;
        }
      }
      return true;
    });
  }

  function sortStudentsList(students) {
    const { key, dir } = state.teacherSort;
    const mul = dir === 'asc' ? 1 : -1;
    return [...students].sort((a, b) => {
      if (key === 'no') {
        if (a.classId !== b.classId) return a.classId.localeCompare(b.classId) * mul;
        return (a.no - b.no) * mul;
      }
      if (key === 'name') {
        return a.name.localeCompare(b.name, 'th') * mul;
      }
      if (key === 'submitted') {
        return (getStudentStats(a).submitted - getStudentStats(b).submitted) * mul;
      }
      if (key === 'missing') {
        return (getStudentStats(a).missing - getStudentStats(b).missing) * mul;
      }
      if (key === 'total') {
        return (getStudentStats(a).totalScore - getStudentStats(b).totalScore) * mul;
      }
      const va = hasScore(a.scores[key]) ? Number(a.scores[key]) : -1;
      const vb = hasScore(b.scores[key]) ? Number(b.scores[key]) : -1;
      return (va - vb) * mul;
    });
  }

  function sortIcon(colKey) {
    if (state.teacherSort.key !== colKey) return '<span class="sort-ind opacity-40">⇅</span>';
    return `<span class="sort-ind">${state.teacherSort.dir === 'asc' ? '▲' : '▼'}</span>`;
  }

  function renderTeacherMissingChips(classScope) {
    if (!els.teacherMissingChips) return;
    const visibleAssignments = state.teacherUnit === 'all'
      ? DATA.assignments
      : DATA.assignments.filter(a => String(a.unit) === state.teacherUnit);

    const chips = [];
    visibleAssignments.forEach(a => {
      const isActive = state.teacherClass === 'all'
        ? DATA.classes.some(c => state.activeAssignmentsByClass[c.id]?.has(a.key))
        : state.activeAssignmentsByClass[state.teacherClass]?.has(a.key);
      if (!isActive) return;

      let missingCount = 0;
      classScope.forEach(s => {
        const activeSet = state.activeAssignmentsByClass[s.classId] || new Set();
        if (activeSet.has(a.key) && !hasScore(s.scores[a.key])) missingCount++;
      });

      const icon = UNIT_META[a.unit]?.itemIcons?.[a.label] || '📌';
      const activeCls = state.teacherMissingItem === a.key ? 'active' : '';
      const zeroCls = missingCount === 0 ? 'is-zero' : '';
      chips.push(`
        <button type="button" class="missing-chip ${activeCls} ${zeroCls}" data-missing-key="${a.key}">
          <span>${icon}</span>
          <span>${escapeHtml(a.unitName)}: ${escapeHtml(a.label)}</span>
          <span class="missing-chip-count">${missingCount === 0 ? 'ครบ' : `ค้าง ${missingCount}`}</span>
        </button>
      `);
    });

    if (chips.length === 0) {
      els.teacherMissingChips.innerHTML = '<span class="text-xs sm:text-sm text-slate-500">ยังไม่มีชิ้นงานที่เปิดกรอกคะแนนในหน่วยที่เลือก</span>';
    } else {
      els.teacherMissingChips.innerHTML = chips.join('');
    }

    if (els.btnResetMissingChip) {
      els.btnResetMissingChip.classList.toggle('hidden', state.teacherMissingItem === 'all');
    }

    els.teacherMissingChips.querySelectorAll('.missing-chip[data-missing-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.missingKey;
        state.teacherMissingItem = state.teacherMissingItem === key ? 'all' : key;
        els.teacherMissingItemFilter.value = state.teacherMissingItem;
        renderTeacherView();
      });
    });
  }

  function updateTeacherViewModeUI() {
    const isCards = state.teacherViewMode === 'cards';
    if (els.teacherTableWrapper) els.teacherTableWrapper.classList.toggle('hidden', isCards);
    if (els.teacherCardGrid) els.teacherCardGrid.classList.toggle('hidden', !isCards);
    if (els.btnToggleTeacherView) {
      els.btnToggleTeacherView.innerHTML = isCards
        ? '<span>📊</span><span>มุมมองตาราง</span>'
        : '<span>🗂️</span><span>มุมมองการ์ด</span>';
    }
  }

  function renderTeacherCards(filtered) {
    if (!els.teacherCardGrid) return;
    if (filtered.length === 0) {
      els.teacherCardGrid.innerHTML = `
        <div class="glass-card p-8 text-center text-slate-500 font-semibold col-span-full">
          😢 ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่เลือก
        </div>`;
      return;
    }

    els.teacherCardGrid.innerHTML = filtered.map(s => {
      const st = getStudentStats(s);
      const avatar = s.gender === 'ญ' ? '👧' : '👦';
      const missingChips = st.missing > 0
        ? st.missingItems.map(a => `<span class="px-2 py-0.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">${escapeHtml(a.unitName)}-${escapeHtml(a.label)}</span>`).join('')
        : '<span class="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">✅ ส่งครบทุกชิ้นแล้ว</span>';

      return `
        <div class="glass-card sheen-card p-4 cursor-pointer hover:scale-[1.01] transition" data-key="${escapeHtml(studentKey(s))}">
          <div class="flex items-start justify-between gap-2 mb-3">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${avatar}</span>
              <div>
                <div class="font-extrabold text-slate-800 leading-snug">${escapeHtml(s.name)}</div>
                <div class="text-xs text-slate-500 font-semibold">${escapeHtml(s.classLabel)} • เลขที่ ${s.no} • รหัส ${escapeHtml(s.studentId)}</div>
              </div>
            </div>
            <span class="status-pill ${st.missing > 0 ? 'status-missing' : 'status-submitted'} text-xs">
              ${st.missing > 0 ? `ค้าง ${st.missing}` : 'ครบ'}
            </span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2 border border-slate-200/80 mb-3">
            <div>
              <div class="text-[11px] text-slate-500 font-semibold">ส่งแล้ว</div>
              <div class="text-sm font-extrabold text-emerald-600">${st.submitted}/${st.activeTotal}</div>
            </div>
            <div>
              <div class="text-[11px] text-slate-500 font-semibold">ค้างส่ง</div>
              <div class="text-sm font-extrabold ${st.missing > 0 ? 'text-rose-600' : 'text-emerald-600'}">${st.missing}</div>
            </div>
            <div>
              <div class="text-[11px] text-slate-500 font-semibold">คะแนนรวม</div>
              <div class="text-sm font-extrabold text-indigo-700">${st.totalScore}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">${missingChips}</div>
        </div>
      `;
    }).join('');

    els.teacherCardGrid.querySelectorAll('[data-key]').forEach(card => {
      card.addEventListener('click', () => {
        const found = DATA.students.find(s => studentKey(s) === card.dataset.key);
        if (found) openStudentModal(found);
      });
    });
  }

  function renderTeacherView() {
    const classScope = state.teacherClass === 'all'
      ? DATA.students
      : DATA.students.filter(s => s.classId === state.teacherClass);

    let totalActiveSlots = 0;
    let totalSubmittedSlots = 0;
    let studentsWithMissing = 0;
    let sumScores = 0;

    classScope.forEach(s => {
      const st = getStudentStats(s);
      totalActiveSlots += st.activeTotal;
      totalSubmittedSlots += st.submitted;
      if (st.missing > 0) studentsWithMissing++;
      sumScores += st.totalScore;
    });

    const submitRate = totalActiveSlots > 0 ? Math.round((totalSubmittedSlots / totalActiveSlots) * 100) : 0;
    const avgScore = classScope.length > 0 ? (sumScores / classScope.length).toFixed(1) : '0.0';
    const scopeLabel = state.teacherClass === 'all'
      ? 'ทุกห้อง (ป.5/1 - ป.5/7)'
      : (DATA.classes.find(c => c.id === state.teacherClass)?.label || state.teacherClass);

    els.teacherKpis.innerHTML = `
      <div class="kpi-box sheen-card">
        <div class="kpi-accent-bar kpi-bar-sky"></div>
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-slate-500">นักเรียน (${escapeHtml(scopeLabel)})</span>
          <span class="text-2xl">🧑‍🎓</span>
        </div>
        <div class="text-3xl font-extrabold text-sky-700 mt-1">${classScope.length} คน</div>
        <div class="text-xs text-slate-500 mt-1">ข้อมูลจาก Google Sheets</div>
      </div>
      <div class="kpi-box sheen-card">
        <div class="kpi-accent-bar kpi-bar-emerald"></div>
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-slate-500">อัตราการส่งงาน</span>
          <span class="text-2xl">📈</span>
        </div>
        <div class="text-3xl font-extrabold text-emerald-600 mt-1">${submitRate}%</div>
        <div class="text-xs text-slate-500 mt-1">${totalSubmittedSlots} / ${totalActiveSlots} ชิ้น (งานที่เปิดแล้ว)</div>
      </div>
      <div class="kpi-box sheen-card">
        <div class="kpi-accent-bar ${studentsWithMissing > 0 ? 'kpi-bar-rose' : 'kpi-bar-emerald'}"></div>
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-slate-500">นักเรียนค้างส่งงาน</span>
          <span class="text-2xl">${studentsWithMissing > 0 ? '⚠️' : '🎉'}</span>
        </div>
        <div class="text-3xl font-extrabold ${studentsWithMissing > 0 ? 'text-rose-600' : 'text-emerald-600'} mt-1">${studentsWithMissing} คน</div>
        <div class="text-xs text-slate-500 mt-1">จากทั้งหมด ${classScope.length} คน</div>
      </div>
      <div class="kpi-box sheen-card">
        <div class="kpi-accent-bar kpi-bar-amber"></div>
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-slate-500">คะแนนรวมเฉลี่ย</span>
          <span class="text-2xl">⭐</span>
        </div>
        <div class="text-3xl font-extrabold text-amber-600 mt-1">${avgScore}</div>
        <div class="text-xs text-slate-500 mt-1">คะแนนเฉลี่ยต่อคน</div>
      </div>
    `;

    renderTeacherMissingChips(classScope);
    updateTeacherViewModeUI();

    const filtered = sortStudentsList(getFilteredTeacherStudents());
    els.teacherTableMeta.textContent = `แสดง ${filtered.length} จาก ${classScope.length} คน`;
    renderTeacherCards(filtered);

    const visibleAssignments = state.teacherUnit === 'all'
      ? DATA.assignments
      : DATA.assignments.filter(a => String(a.unit) === state.teacherUnit);

    const showClassCol = state.teacherClass === 'all';
    const nonStickyCols = showClassCol ? 2 : 1; // รหัส + (optional ห้อง)

    const unitGroups = [];
    visibleAssignments.forEach(a => {
      const last = unitGroups[unitGroups.length - 1];
      if (last && last.unit === a.unit) {
        last.count++;
      } else {
        const meta = UNIT_META[a.unit] || { thClass: 'th-info', emoji: '📘' };
        const fullName = a.unitTitle ? `${meta.emoji} ${a.unitName} ${a.unitTitle}` : `${meta.emoji} ${a.unitName}`;
        unitGroups.push({ unit: a.unit, name: fullName, thClass: meta.thClass, count: 1 });
      }
    });

    const totalVisibleMax = visibleAssignments.reduce((acc, a) => acc + (hasMaxScore(a) ? Number(a.maxScore) : 0), 0);

    els.teacherTableHead.innerHTML = `
      <tr class="unit-header-row">
        <th colspan="2" class="th-info sticky-info">🧑‍🎓 รายชื่อนักเรียน</th>
        <th colspan="${nonStickyCols}" class="th-info">รหัส</th>
        ${unitGroups.map(g => `<th colspan="${g.count}" class="${g.thClass}">${escapeHtml(g.name)}</th>`).join('')}
        <th colspan="3" class="th-summary">🏆 สรุป</th>
      </tr>
      <tr class="sub-header-row">
        <th class="col-no sticky-col-1 sortable" data-sort="no">ที่ ${sortIcon('no')}</th>
        <th class="col-name sticky-col-2 sortable" data-sort="name">ชื่อ-นามสกุล ${sortIcon('name')}</th>
        ${showClassCol ? '<th>ห้อง</th>' : ''}
        <th>รหัส</th>
        ${visibleAssignments.map(a => `<th class="sortable" data-sort="${a.key}">${escapeHtml(a.label)}${sortIcon(a.key)}${hasMaxScore(a) ? `<div class="th-max">(${a.maxScore})</div>` : ''}</th>`).join('')}
        <th class="sortable" data-sort="submitted">ส่งแล้ว ${sortIcon('submitted')}</th>
        <th class="sortable" data-sort="missing">ค้างส่ง ${sortIcon('missing')}</th>
        <th class="sortable" data-sort="total">รวม ${sortIcon('total')}${totalVisibleMax > 0 ? `<div class="th-max">(${totalVisibleMax})</div>` : ''}</th>
      </tr>
    `;

    els.teacherTableHead.querySelectorAll('th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.teacherSort.key === key) {
          state.teacherSort.dir = state.teacherSort.dir === 'asc' ? 'desc' : 'asc';
        } else {
          state.teacherSort.key = key;
          state.teacherSort.dir = (key === 'no' || key === 'name') ? 'asc' : 'desc';
        }
        renderTeacherView();
      });
    });

    if (filtered.length === 0) {
      els.teacherTableBody.innerHTML = `
        <tr>
          <td colspan="${2 + nonStickyCols + visibleAssignments.length + 3}" class="py-10 text-slate-500 font-semibold">
            😢 ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่เลือก
          </td>
        </tr>
      `;
      return;
    }

    els.teacherTableBody.innerHTML = filtered.map(s => {
      const st = getStudentStats(s);
      const scoreCells = visibleAssignments.map(a => {
        const val = s.scores[a.key];
        const isActive = st.activeSet.has(a.key);
        if (hasScore(val)) {
          return `<td><span class="cell-badge cell-submitted">${escapeHtml(val)}</span></td>`;
        } else if (isActive) {
          return `<td><span class="cell-badge cell-missing">ค้าง</span></td>`;
        } else {
          return `<td><span class="cell-upcoming">-</span></td>`;
        }
      }).join('');

      const missingBadge = st.missing > 0
        ? `<span class="status-pill status-missing text-xs">${st.missing}</span>`
        : `<span class="status-pill status-submitted text-xs">0</span>`;

      return `
        <tr data-key="${escapeHtml(studentKey(s))}">
          <td class="col-no sticky-col-1 font-semibold text-slate-600">${s.no}</td>
          <td class="col-name sticky-col-2"><strong class="text-slate-800">${escapeHtml(s.name)}</strong></td>
          ${showClassCol ? `<td><span class="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">${escapeHtml(s.classLabel)}</span></td>` : ''}
          <td class="font-semibold text-slate-600">${escapeHtml(s.studentId)}</td>
          ${scoreCells}
          <td class="font-semibold">${st.submitted}/${st.activeTotal}</td>
          <td>${missingBadge}</td>
          <td><strong class="text-indigo-700">${st.totalScore}</strong></td>
        </tr>
      `;
    }).join('');

    els.teacherTableBody.querySelectorAll('tr[data-key]').forEach(tr => {
      tr.addEventListener('click', () => {
        const found = DATA.students.find(s => studentKey(s) === tr.dataset.key);
        if (found) openStudentModal(found);
      });
    });
  }

  function openStudentModal(student) {
    els.studentModalBody.innerHTML = buildStudentReportHtml(student, true);
    bindReportCardActions(els.studentModalBody, student);
    els.studentModal.classList.remove('hidden');
  }

  function closeStudentModal() {
    els.studentModal.classList.add('hidden');
  }

  // Copy & Export utilities
  function copyToClipboard(text, title, subtitle) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text)
        .then(() => notifyToast('success', title, subtitle))
        .catch(() => fallbackCopy(text, title, subtitle));
    } else {
      fallbackCopy(text, title, subtitle);
    }
  }

  function fallbackCopy(text, title, subtitle) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    notifyToast('success', title, subtitle);
  }

  function copyMissingListForLine() {
    const filtered = getFilteredTeacherStudents().filter(s => getStudentStats(s).missing > 0);
    if (filtered.length === 0) {
      notifyDialog('info', 'ไม่มีงานค้างส่ง 🎉', 'นักเรียนในรายการที่เลือกส่งงานครบหมดทุกคนแล้วครับ!');
      return;
    }

    const scopeLabel = state.teacherClass === 'all'
      ? 'ป.5 ทุกห้อง'
      : (DATA.classes.find(c => c.id === state.teacherClass)?.label || state.teacherClass);

    const lines = [
      `📢 แจ้งรายชื่อนักเรียนค้างส่งงาน วิชาวิทยาศาสตร์ ${scopeLabel} (เทอม 2/2569)`,
      `อัปเดตข้อมูล: ${formatThaiDateTime(DATA.updatedAt)}`,
      ''
    ];

    filtered.forEach(s => {
      const st = getStudentStats(s);
      const missingList = state.teacherMissingItem !== 'all'
        ? st.missingItems.filter(a => a.key === state.teacherMissingItem)
        : st.missingItems;
      const prefix = state.teacherClass === 'all' ? `[${s.classLabel}] ` : '';
      lines.push(`${prefix}เลขที่ ${s.no} ${s.name} — ค้าง: ${missingList.map(a => `${a.unitName}(${a.label})`).join(', ')}`);
    });

    lines.push('', `รวมค้างส่ง ${filtered.length} คน`);
    copyToClipboard(lines.join('\n'), `คัดลอกรายชื่อค้างส่ง ${filtered.length} คนแล้ว!`, 'พร้อมวางแจ้งเตือนในกลุ่ม LINE');
  }

  function exportFilteredCsv() {
    const filtered = getFilteredTeacherStudents();
    const headers = ['ห้อง', 'ที่', 'เลขประจำตัว', 'เพศ', 'ชื่อ-นามสกุล',
      ...DATA.assignments.map(a => `${a.unitName}-${a.label}${hasMaxScore(a) ? `(เต็ม ${a.maxScore})` : ''}`),
      'ส่งแล้ว', 'ค้างส่ง', 'คะแนนรวม'
    ];

    const rows = [headers];
    filtered.forEach(s => {
      const st = getStudentStats(s);
      rows.push([
        s.classLabel,
        s.no,
        s.studentId,
        s.gender,
        s.name,
        ...DATA.assignments.map(a => hasScore(s.scores[a.key]) ? s.scores[a.key] : ''),
        st.submitted,
        st.missing,
        st.totalScore
      ]);
    });

    const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scores_${state.teacherClass}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('success', 'ดาวน์โหลด CSV สำเร็จ!', `บันทึกข้อมูลจำนวน ${filtered.length} รายการ`);
  }

  // Load one sheet via Google Visualization JSONP (<script> tag) — works on file://, http://, and https:// without CORS issues
  function fetchSheetViaJsonp(spreadsheetId, sheetName, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
      const cbName = `__gsheetsCb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const script = document.createElement('script');
      let settled = false;

      function cleanup() {
        if (script.parentNode) script.parentNode.removeChild(script);
        try { delete window[cbName]; } catch { window[cbName] = undefined; }
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('หมดเวลาเชื่อมต่อ Google Sheets'));
      }, timeoutMs);

      window[cbName] = (response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        if (!response || response.status === 'error') {
          reject(new Error('Google Sheets ส่งกลับข้อผิดพลาด (ตรวจสอบสิทธิ์การแชร์ไฟล์)'));
          return;
        }
        resolve(response);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error('เชื่อมต่อ Google Sheets ไม่สำเร็จ (ตรวจสอบอินเทอร์เน็ตหรือสิทธิ์แชร์ไฟล์)'));
      };

      const tqx = encodeURIComponent(`out:json;responseHandler:${cbName}`);
      script.src = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=${tqx}&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
      document.head.appendChild(script);
    });
  }

  // Live Google Sheets sync via JSONP
  async function tryLiveSyncFromGoogleSheets(silent = false) {
    const btn = els.btnLiveSync;
    if (!silent) {
      btn.disabled = true;
      showLoading('กำลังซิงก์ข้อมูลล่าสุด...', 'กำลังดึงคะแนนทั้ง 7 ห้อง (ป.5/1 - ป.5/7) จาก Google Sheets 🚀');
    }

    try {
      const idByClassNo = new Map();
      const idByClassName = new Map();
      DATA.students.forEach(s => {
        if (s.studentId) {
          idByClassNo.set(`${s.classId}__${s.no}`, s.studentId);
          idByClassName.set(`${s.classId}__${s.name}`, s.studentId);
        }
      });

      const responses = await Promise.all(
        DATA.classes.map(cls => fetchSheetViaJsonp(DATA.spreadsheetId, cls.id).then(parsed => ({ cls, parsed })))
      );

      const newStudents = [];
      for (const { cls, parsed } of responses) {
        const rows = parsed.table?.rows || [];

        rows.forEach(row => {
          const cells = row.c || [];
          const noVal = cells[0]?.v;
          const idVal = cells[1]?.f ?? cells[1]?.v;
          const genderVal = cells[2]?.v;
          const nameVal = cells[3]?.v;

          if (!nameVal || String(nameVal).trim() === '' || String(nameVal).includes('ชื่อ-นามสกุล')) return;
          const noInt = parseInt(noVal, 10);
          if (Number.isNaN(noInt)) return;

          const cleanName = String(nameVal).trim().replace(/\s+/g, ' ');
          let cleanId = (idVal !== null && idVal !== undefined) ? String(idVal).trim() : '';
          if (!cleanId) {
            cleanId = idByClassName.get(`${cls.id}__${cleanName}`)
              || idByClassNo.get(`${cls.id}__${noInt}`)
              || (window.LEADING_ZERO_IDS && window.LEADING_ZERO_IDS[`${cls.id}_${noInt}`])
              || '';
          } else if (/^\d{4}$/.test(cleanId)) {
            cleanId = cleanId.padStart(5, '0');
          }

          const scores = {};
          DATA.assignments.forEach(a => {
            const c = cells[a.index];
            const val = c ? (c.v !== null && c.v !== undefined ? c.v : null) : null;
            scores[a.key] = val === '' ? null : val;
          });

          newStudents.push({
            classId: cls.id,
            classLabel: cls.label,
            no: noInt,
            studentId: cleanId,
            gender: String(genderVal ?? '').trim(),
            name: cleanName,
            scores
          });
        });
      }

      if (newStudents.length === 0) throw new Error('ไม่พบแถวข้อมูลนักเรียนในชีต');
      DATA.students = newStudents;
      DATA.updatedAt = new Date().toISOString();
      computeActiveAssignments();
      initHeader();
      renderTeacherClassPills();
      renderMissingItemFilter();
      renderTeacherView();
      if (state.selectedStudentKey) {
        const st = DATA.students.find(s => studentKey(s) === state.selectedStudentKey);
        if (st) selectStudent(st, false);
      } else {
        resolveInitialStudent();
      }
      renderStudentClassRoster();
      if (!silent) {
        hideLoading();
        notifyDialog('success', 'ซิงก์ข้อมูลสำเร็จ! 🎉', `อัปเดตคะแนนล่าสุดจาก Google Sheets ครบทั้งหมด ${newStudents.length} คนเรียบร้อยแล้ว`);
      }
    } catch (err) {
      if (!silent) {
        hideLoading();
        notifyDialog('error', 'ไม่สามารถซิงก์ข้อมูลได้', err.message || 'กรุณาตรวจสอบอินเทอร์เน็ตหรือสิทธิ์การแชร์ไฟล์ Google Sheets');
      }
    } finally {
      if (!silent) {
        btn.disabled = false;
        hideLoading();
      }
    }
  }

  function switchMode(targetMode) {
    state.mode = targetMode;
    els.modeTabs.forEach(t => {
      const active = t.dataset.mode === state.mode;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    els.studentMode.classList.toggle('hidden', state.mode !== 'student');
    els.teacherMode.classList.toggle('hidden', state.mode !== 'teacher');
    if (state.mode === 'teacher') {
      renderTeacherView();
    }
  }

  // Event listeners
  function bindEvents() {
    els.modeTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        switchMode(tab.dataset.mode);
      });
    });

    if (els.btnResetMissingChip) {
      els.btnResetMissingChip.addEventListener('click', () => {
        state.teacherMissingItem = 'all';
        els.teacherMissingItemFilter.value = 'all';
        renderTeacherView();
      });
    }

    if (els.btnToggleTeacherView) {
      els.btnToggleTeacherView.addEventListener('click', () => {
        state.teacherViewMode = state.teacherViewMode === 'table' ? 'cards' : 'table';
        updateTeacherViewModeUI();
      });
    }

    els.studentSearchInput.addEventListener('input', renderStudentSuggestions);
    els.studentSearchInput.addEventListener('focus', renderStudentSuggestions);

    els.btnClearStudentSearch.addEventListener('click', () => {
      els.studentSearchInput.value = '';
      state.selectedStudentKey = null;
      els.btnClearStudentSearch.classList.add('hidden');
      try { localStorage.removeItem(LAST_STUDENT_STORAGE_KEY); } catch {}
      if (window.location.protocol !== 'file:' && window.history && window.history.replaceState && window.location.search) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      renderStudentSuggestions();
      els.studentSearchInput.focus();
    });

    els.studentClassFilter.addEventListener('change', () => {
      state.studentClassFilter = els.studentClassFilter.value;
      renderStudentClassRoster();
      renderStudentSuggestions();
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#studentMode .glass-card')) {
        els.studentSuggestions.classList.add('hidden');
      }
    });

    els.teacherSearchInput.addEventListener('input', () => {
      state.teacherSearch = els.teacherSearchInput.value;
      renderTeacherView();
    });

    els.teacherUnitFilter.addEventListener('change', () => {
      state.teacherUnit = els.teacherUnitFilter.value;
      renderTeacherView();
    });

    els.teacherStatusFilter.addEventListener('change', () => {
      state.teacherStatus = els.teacherStatusFilter.value;
      renderTeacherView();
    });

    els.teacherMissingItemFilter.addEventListener('change', () => {
      state.teacherMissingItem = els.teacherMissingItemFilter.value;
      renderTeacherView();
    });

    els.btnCopyMissingList.addEventListener('click', copyMissingListForLine);
    els.btnExportCsv.addEventListener('click', exportFilteredCsv);
    els.btnLiveSync.addEventListener('click', () => tryLiveSyncFromGoogleSheets(false));

    els.btnCloseModal.addEventListener('click', closeStudentModal);
    els.studentModal.addEventListener('click', (e) => {
      if (e.target === els.studentModal) closeStudentModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeStudentModal();
    });
  }

  function renderWorksheetLibrary() {
    if (!els.worksheetLibraryContainer) return;
    const entries = Object.entries(WORKSHEETS);
    if (entries.length === 0) {
      els.worksheetLibraryContainer.innerHTML = '';
      return;
    }

    const cardsHtml = entries.map(([key, ws]) => {
      const meta = UNIT_META[ws.unit] || { emoji: '📘', itemIcons: {} };
      const icon = meta.itemIcons?.[ws.label] || '📄';
      return `
        <a href="${escapeHtml(getWorksheetUrl(ws))}" target="_blank" rel="noopener noreferrer" class="ws-library-card">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl shrink-0">${icon}</div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-indigo-600">${escapeHtml(ws.unitName)} • งาน${escapeHtml(ws.label)}</div>
              <div class="font-extrabold text-slate-800 text-sm sm:text-base truncate">${escapeHtml(ws.title)}</div>
            </div>
          </div>
          <span class="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-bold shrink-0 shadow-sm">📄 เปิด PDF</span>
        </a>
      `;
    }).join('');

    els.worksheetLibraryContainer.innerHTML = `
      <div class="glass-card sheen-card overflow-hidden">
        <div class="topic-banner banner-unit-5 px-5 py-3.5 text-white flex items-center justify-between flex-wrap gap-2">
          <div class="font-extrabold text-base flex items-center gap-2">
            <span>📚</span>
            <span>คลังใบงานวิทยาศาสตร์ ป.5 (ดาวน์โหลด PDF สำหรับนักเรียนที่ค้างส่ง)</span>
          </div>
          <span class="text-xs font-bold bg-white/25 px-3 py-1 rounded-full">${entries.length} ใบงาน</span>
        </div>
        <div class="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          ${cardsHtml}
        </div>
      </div>
    `;
  }

  // Bootstrap with smooth Loading Overlay reveal
  computeActiveAssignments();
  initHeader();
  initClassSelectors();
  bindEvents();
  renderTeacherView();
  renderWorksheetLibrary();
  resolveInitialStudent();

  setTimeout(() => {
    hideLoading();
  }, 450);

  // Auto-refresh in background when hosted online (https://)
  if (window.location.protocol === 'https:') {
    tryLiveSyncFromGoogleSheets(true);
  }
})();
