/* ================================================================
   ASCEND PRO — script.js
   Modular vanilla JS. No frameworks. Full offline capability.
   ================================================================
   MODULES:
   1. Storage & State
   2. Helpers
   3. Navigation
   4. Dashboard
   5. Workouts
   6. Habits
   7. Reminders
   8. Calendar
   9. NoFap
   10. Analytics
   11. Body Metrics
   12. Goals
   13. Focus Mode
   14. Settings & Export
   15. Init
   ================================================================ */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 1. STORAGE & STATE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const STORE = {
  workouts:    'ap_workouts',
  habits:      'ap_habits',
  habitLogs:   'ap_habitLogs',
  reminders:   'ap_reminders',
  nofap:       'ap_nofap',
  metrics:     'ap_metrics',
  goals:       'ap_goals',
  settings:    'ap_settings',
  reflection:  'ap_reflection',
};

/** Central app state — everything in memory, synced to localStorage */
const S = {
  workouts:    [],
  habits:      [],
  habitLogs:   {},     // { id: { 'YYYY-MM-DD': true } }
  reminders:   [],
  nofap:       null,   // { startDate, longestStreak, relapses[] }
  metrics:     [],     // [ { date, weight, bf, sleep, mood } ]
  goals:       [],
  settings:    { dark: true, hardMode: false },
  reflection:  {},     // { 'YYYY-WW': text }
  activeWk:    null,   // in-progress workout (not persisted)
};

function loadAll() {
  S.workouts  = lsGet(STORE.workouts,   []);
  S.habits    = lsGet(STORE.habits,     []);
  S.habitLogs = lsGet(STORE.habitLogs,  {});
  S.reminders = lsGet(STORE.reminders,  []);
  S.nofap     = lsGet(STORE.nofap,      null);
  S.metrics   = lsGet(STORE.metrics,    []);
  S.goals     = lsGet(STORE.goals,      []);
  S.settings  = lsGet(STORE.settings,   { dark: true, hardMode: false });
  S.reflection = lsGet(STORE.reflection, {});
}

function persist(key) {
  const map = {
    workouts: STORE.workouts, habits: STORE.habits, habitLogs: STORE.habitLogs,
    reminders: STORE.reminders, nofap: STORE.nofap, metrics: STORE.metrics,
    goals: STORE.goals, settings: STORE.settings, reflection: STORE.reflection,
  };
  if (map[key]) localStorage.setItem(map[key], JSON.stringify(S[key]));
}

function lsGet(key, def) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; }
  catch { return def; }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 2. HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

/** Returns today as YYYY-MM-DD (local time) */
function today() { return isoDate(new Date()); }

function isoDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function pad(n) { return String(n).padStart(2,'0'); }

/** Parse YYYY-MM-DD as LOCAL date (avoids UTC shift) */
function parseLocalDate(str) {
  const [y,m,d] = str.split('-').map(Number);
  return new Date(y, m-1, d);
}

function daysBetween(a, b) {
  return Math.round((parseLocalDate(b) - parseLocalDate(a)) / 86400000);
}

function formatDate(str) {
  return parseLocalDate(str).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
}

function formatRelDate(str) {
  const diff = daysBetween(str, today());
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return formatDate(str);
}

/** Get ISO week string YYYY-WW */
function isoWeek(d = new Date()) {
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-${pad(week)}`;
}

function showToast(msg, dur = 2200) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 3. NAVIGATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let currentPage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
  const pg = document.getElementById(`page-${page}`);
  const nb = document.querySelector(`.nav-tab[data-page="${page}"]`);
  if (pg) pg.classList.add('active');
  if (nb) nb.classList.add('active');
  currentPage = page;
  renderPage(page);
}

const PAGE_RENDERERS = {
  dashboard: renderDashboard,
  workout:   renderWorkout,
  habits:    renderHabits,
  analytics: renderAnalytics,
  metrics:   renderMetrics,
  goals:     renderGoals,
  calendar:  renderCalendar,
  reminders: renderReminders,
  nofap:     renderNoFap,
  history:   renderHistory,
  settings:  renderSettings,
};

function renderPage(page) {
  if (PAGE_RENDERERS[page]) PAGE_RENDERERS[page]();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 4. DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderDashboard() {
  const todayStr = today();
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'GOOD MORNING' : hour < 18 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
  document.getElementById('dash-greet').textContent = greet;

  // Habit stats
  const habits = S.habits;
  const doneToday = habits.filter(h => S.habitLogs[h.id]?.[todayStr]).length;
  const pct = habits.length ? Math.round((doneToday / habits.length) * 100) : 0;
  const maxStreak = habits.reduce((m, h) => Math.max(m, calcHabitStreak(h.id)), 0);

  document.getElementById('stat-workouts').textContent  = S.workouts.length;
  document.getElementById('stat-streak').textContent    = maxStreak;
  document.getElementById('d-habit-bar').style.width    = pct + '%';
  document.getElementById('d-habit-pct').textContent    = pct + '%';
  document.getElementById('d-habit-txt').textContent    = habits.length
    ? `${doneToday} of ${habits.length} done` : 'No habits yet';

  // Discipline score
  const score = calcDisciplineScore(todayStr);
  document.getElementById('score-num').textContent = score;
  document.getElementById('score-bar').style.width = score + '%';
  document.getElementById('score-ring').style.setProperty('--pct', score);
  document.getElementById('score-breakdown').textContent = getDisciplineBreakdown(todayStr);

  // NoFap
  const nfStr = nofapStreak();
  const nfLong = S.nofap?.longestStreak ?? 0;
  document.getElementById('d-nf-streak').textContent = S.nofap ? `${nfStr}d` : '—';
  document.getElementById('d-nf-label').textContent  = S.nofap
    ? (nfStr === 1 ? '1 day clean' : `${nfStr} days clean · tap to manage`) : 'Not started · tap to begin';
  document.getElementById('d-nf-longest').textContent = S.nofap ? `${nfLong}d` : '—';

  // Body metrics summary
  const lastMetric = S.metrics[S.metrics.length - 1];
  const mg = document.getElementById('d-metrics');
  if (lastMetric) {
    mg.innerHTML = `
      <div class="metric-card"><div class="metric-val accent">${lastMetric.weight ?? '—'}</div><div class="metric-lbl">Weight kg</div></div>
      <div class="metric-card"><div class="metric-val blue">${lastMetric.sleep ?? '—'}</div><div class="metric-lbl">Sleep hrs</div></div>`;
  } else {
    mg.innerHTML = `<div class="metric-card" onclick="navigate('metrics')" style="grid-column:1/-1;cursor:pointer"><div class="mono dim" style="font-size:12px;text-align:center">No metrics yet · tap to log</div></div>`;
  }

  // Reminders today
  const todayRems = S.reminders.filter(r => r.date === todayStr && !r.done);
  const remEl = document.getElementById('d-reminders');
  if (todayRems.length) {
    remEl.innerHTML = todayRems.map(r => `
      <div class="card-inset mb8 card-tap" onclick="navigate('reminders')">
        <div style="font-size:13px;font-weight:600">⏰ ${r.title}</div>
        ${r.note ? `<div class="mono dim mt4" style="font-size:11px">${r.note}</div>` : ''}
      </div>`).join('');
  } else {
    remEl.innerHTML = `<div class="card-inset" style="text-align:center;color:var(--text3)"><span class="mono" style="font-size:12px">All clear today</span></div>`;
  }

  // Today's workout
  const todayWk = S.workouts.find(w => w.date === todayStr);
  const wkEl = document.getElementById('d-workout');
  if (S.activeWk) {
    wkEl.innerHTML = `
      <div class="pill pill-accent mb8"><div class="dot-pulse"></div> In Progress</div>
      <div class="card-inset row sb">
        <div><div style="font-weight:700;font-size:14px">${S.activeWk.name}</div><div class="mono dim mt4" style="font-size:11px">${S.activeWk.exercises.length} exercise(s)</div></div>
        <button class="btn btn-accent btn-sm" onclick="navigate('workout')">Continue →</button>
      </div>`;
  } else if (todayWk) {
    wkEl.innerHTML = `<div class="card-inset"><div style="font-weight:700">✓ ${todayWk.name}</div><div class="mono dim mt4" style="font-size:11px">${todayWk.exercises.length} exercises · done today</div></div>`;
  } else {
    wkEl.innerHTML = `
      <div class="card-inset" style="text-align:center;padding:20px">
        <div style="font-size:22px;margin-bottom:8px">🏋️</div>
        <div class="mono dim" style="font-size:12px;margin-bottom:12px">No workout today</div>
        <button class="btn btn-accent btn-sm" onclick="navigate('workout');openModal('modal-workout')">Start Workout</button>
      </div>`;
  }
}

// ── Discipline Score ─────────────────────────────────

function calcDisciplineScore(dateStr) {
  let score = 0;
  // Workout done: +30
  if (S.workouts.find(w => w.date === dateStr)) score += 30;
  // Habits: up to 30 points
  const habits = S.habits;
  if (habits.length) {
    const done = habits.filter(h => S.habitLogs[h.id]?.[dateStr]).length;
    score += Math.round((done / habits.length) * 30);
  }
  // NoFap active: +20
  if (S.nofap?.startDate && nofapStreak() > 0) score += 20;
  // Reminders: completed today: +10
  const remsDone = S.reminders.filter(r => r.date === dateStr && r.done).length;
  const remsTotal = S.reminders.filter(r => r.date === dateStr).length;
  if (remsTotal) score += Math.round((remsDone / remsTotal) * 10);
  else score += 10; // no reminders = no penalty
  // Body metric logged today: +10
  if (S.metrics.find(m => m.date === dateStr)) score += 10;
  return Math.min(100, score);
}

function getDisciplineBreakdown(dateStr) {
  const parts = [];
  if (S.workouts.find(w => w.date === dateStr)) parts.push('workout +30');
  const h = S.habits;
  if (h.length) {
    const d = h.filter(x => S.habitLogs[x.id]?.[dateStr]).length;
    parts.push(`habits ${d}/${h.length}`);
  }
  if (S.nofap?.startDate) parts.push(`nofap ${nofapStreak()}d`);
  return parts.join(' · ') || 'Start your day';
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 5. WORKOUTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderWorkout() {
  const el = document.getElementById('workout-content');
  el.innerHTML = '';
  if (S.activeWk) {
    renderActiveWorkout(el);
  } else {
    el.innerHTML = `
      <div style="padding:0 14px 14px">
        <button class="btn btn-accent btn-full" onclick="openModal('modal-workout')">＋ Start New Workout</button>
      </div>`;
  }
}

function renderActiveWorkout(el) {
  const w = S.activeWk;
  const exHTML = w.exercises.map((ex, ei) => `
    <div class="ex-card" id="ex${ei}">
      <div class="row sb mb8">
        <div>
          <div style="font-size:14px;font-weight:700">${ex.name}</div>
          <div class="mono dim" style="font-size:10px">${ex.muscle.toUpperCase()}</div>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="removeExercise(${ei})">✕</button>
      </div>
      <div id="sets${ei}">
        ${ex.sets.map((s,si) => `
          <div class="set-row">
            <span class="set-lbl">S${si+1}</span>
            <input class="set-inp" type="number" placeholder="kg"   value="${s.weight||''}" onchange="setVal(${ei},${si},'weight',this.value)" inputmode="decimal">
            <input class="set-inp" type="number" placeholder="reps" value="${s.reps||''}"   onchange="setVal(${ei},${si},'reps',this.value)"   inputmode="numeric">
            <button class="set-done ${s.done?'checked':''}" onclick="toggleSetDone(${ei},${si})">✓</button>
          </div>`).join('')}
      </div>
      <div class="row gap8 mt8">
        <button class="btn btn-ghost btn-sm" onclick="addSet(${ei})">＋ Set</button>
        <button class="btn btn-ghost btn-sm" onclick="rmSet(${ei})">− Set</button>
      </div>
    </div>`).join('');

  el.innerHTML = `
    <div style="padding:0 14px">
      <div class="pill pill-accent mb8"><div class="dot-pulse"></div> ${w.name}</div>
      <div class="card-inset mb12 row sb">
        <div>
          <div style="font-weight:700">${w.name}</div>
          <div class="mono dim" style="font-size:11px">Started ${new Date(w.startTime).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>
        </div>
        <div class="mono dim" style="font-size:11px">${w.exercises.length} exs</div>
      </div>
    </div>
    <div style="padding:0 14px">${exHTML}</div>
    <div style="padding:0 14px mt8">
      <button class="btn btn-ghost btn-full mb8" onclick="openModal('modal-exercise')">＋ Add Exercise</button>
      <button class="btn btn-accent btn-full mb8" onclick="finishWorkout()">Finish Workout</button>
      <button class="btn btn-danger btn-full btn-sm" onclick="discardWorkout()">Discard</button>
    </div>`;
}

function createWorkout() {
  const name = document.getElementById('wk-name').value.trim() || 'Workout';
  S.activeWk = { id: uid(), name, date: today(), startTime: Date.now(), exercises: [] };
  closeModal('modal-workout');
  renderWorkout();
  showToast('Workout started 💪');
}

function addExercise() {
  const name   = document.getElementById('ex-name').value.trim();
  if (!name) { showToast('Enter exercise name'); return; }
  const muscle = document.getElementById('ex-muscle').value;
  const sets   = parseInt(document.getElementById('ex-sets').value) || 3;
  const reps   = document.getElementById('ex-reps').value;
  const weight = document.getElementById('ex-weight').value;
  S.activeWk.exercises.push({
    name, muscle,
    sets: Array.from({length:sets}, () => ({reps, weight, done: false}))
  });
  closeModal('modal-exercise');
  renderWorkout();
  showToast(`${name} added`);
}

function removeExercise(i) { S.activeWk.exercises.splice(i,1); renderWorkout(); }
function addSet(i) {
  const ex = S.activeWk.exercises[i]; const last = ex.sets[ex.sets.length-1]||{};
  ex.sets.push({reps:last.reps||'', weight:last.weight||'', done:false});
  renderWorkout();
}
function rmSet(i) { const ex = S.activeWk.exercises[i]; if(ex.sets.length>1){ex.sets.pop();renderWorkout();} }
function setVal(ei, si, field, val) { S.activeWk.exercises[ei].sets[si][field] = val; }
function toggleSetDone(ei, si) {
  const s = S.activeWk.exercises[ei].sets[si]; s.done = !s.done;
  const btn = document.querySelectorAll(`#ex${ei} .set-done`)[si];
  if (btn) btn.classList.toggle('checked', s.done);
}

function finishWorkout() {
  if (!S.activeWk.exercises.length) { showToast('Add at least one exercise'); return; }
  S.workouts.unshift({...S.activeWk, endTime: Date.now()});
  persist('workouts');
  S.activeWk = null;
  renderWorkout();
  renderDashboard();
  showToast('Workout saved! 🎉');
}
function discardWorkout() {
  if (!confirm('Discard workout?')) return;
  S.activeWk = null; renderWorkout();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 6. HABITS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function calcHabitStreak(id) {
  const logs = S.habitLogs[id] || {};
  const d = new Date(); let streak = 0;
  while (true) {
    const k = isoDate(d);
    if (logs[k]) { streak++; d.setDate(d.getDate()-1); } else break;
  }
  return streak;
}

function calcLongestHabitStreak(id) {
  const logs  = S.habitLogs[id] || {};
  const dates = Object.keys(logs).filter(k => logs[k]).sort();
  let longest=0, cur=0, prev=null;
  for (const d of dates) {
    cur = prev && daysBetween(prev,d)===1 ? cur+1 : 1;
    longest = Math.max(longest, cur); prev = d;
  }
  return longest;
}

/** Hard mode: if any day was missed, streak resets at last miss */
function calcHardStreak(id) {
  const logs = S.habitLogs[id] || {};
  const d = new Date(); let streak = 0;
  while (true) {
    const k = isoDate(d);
    if (logs[k]) { streak++; d.setDate(d.getDate()-1); }
    else { break; }
  }
  return streak;
}

function renderHabits() {
  const el = document.getElementById('habits-content');
  el.innerHTML = '';
  if (!S.habits.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">🎯</div><p>Add your first habit above</p></div>`;
    return;
  }
  S.habits.forEach(h => {
    const done    = !!S.habitLogs[h.id]?.[today()];
    const streak  = S.settings.hardMode ? calcHardStreak(h.id) : calcHabitStreak(h.id);
    const longest = calcLongestHabitStreak(h.id);

    const row = document.createElement('div');
    row.className = `habit-row ${done ? 'done' : ''}`;
    row.innerHTML = `
      <div class="hcheck">${done ? '✓' : ''}</div>
      <div class="flex1">
        <div style="font-size:14px;font-weight:600">${h.name}</div>
        <div class="mono dim" style="font-size:11px;margin-top:2px">Best: ${longest}d</div>
      </div>
      <div class="pill ${done ? 'pill-green' : 'pill-accent'}" style="font-size:11px">🔥 ${streak}</div>`;
    row.addEventListener('click', () => toggleHabit(h.id));

    // Long press → delete
    let timer;
    row.addEventListener('pointerdown', () => { timer = setTimeout(() => deleteHabit(h.id, h.name), 650); });
    row.addEventListener('pointerup',   () => clearTimeout(timer));
    row.addEventListener('pointercancel', () => clearTimeout(timer));
    el.appendChild(row);
  });
}

function toggleHabit(id) {
  const t = today();
  if (!S.habitLogs[id]) S.habitLogs[id] = {};
  const was = S.habitLogs[id][t];
  S.habitLogs[id][t] = !was;
  persist('habitLogs');
  renderHabits(); renderDashboard();
  showToast(was ? 'Unmarked' : '✓ Habit done!');
}

function addHabit() {
  const name = document.getElementById('hab-name').value.trim();
  if (!name) { showToast('Enter habit name'); return; }
  if (S.habits.find(h => h.name.toLowerCase() === name.toLowerCase())) { showToast('Already exists'); return; }
  S.habits.push({ id: uid(), name });
  persist('habits');
  closeModal('modal-habit');
  renderHabits(); renderDashboard();
  showToast(`"${name}" added`);
}

function deleteHabit(id, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  S.habits = S.habits.filter(h => h.id !== id);
  delete S.habitLogs[id];
  persist('habits'); persist('habitLogs');
  renderHabits(); renderDashboard();
  showToast('Habit deleted');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 7. REMINDERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let remFilter = 'today';

function setRemFilter(f) {
  remFilter = f;
  document.querySelectorAll('#rem-tabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.f === f));
  renderReminders();
}

function renderReminders() {
  const el = document.getElementById('reminders-content');
  el.innerHTML = '';
  const t = today();
  let items = S.reminders.slice();
  if (remFilter === 'today')    items = items.filter(r => r.date === t);
  else if (remFilter === 'upcoming') items = items.filter(r => r.date > t && !r.done);
  else if (remFilter === 'done')     items = items.filter(r => r.done);
  items.sort((a,b) => a.date.localeCompare(b.date));

  if (!items.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📭</div><p>No ${remFilter} reminders</p></div>`; return;
  }
  items.forEach(r => {
    const past = r.date < t && !r.done;
    const row = document.createElement('div');
    row.className = `rem-row ${r.done?'done':''}`;
    row.innerHTML = `
      <div class="rem-check" onclick="toggleReminder('${r.id}')">✓</div>
      <div class="flex1">
        <div style="font-size:14px;font-weight:600">${r.title}</div>
        <div class="mono dim" style="font-size:11px;margin-top:3px">
          ${past?'<span style="color:var(--red)">Overdue · </span>':''}${formatRelDate(r.date)}${r.note?' · '+r.note:''}
        </div>
      </div>
      <div class="row gap4">
        <button class="btn btn-ghost btn-sm btn-icon" style="font-size:13px" onclick="editReminder('${r.id}')">✎</button>
        <button class="btn btn-ghost btn-sm btn-icon" style="font-size:13px;color:var(--red)" onclick="deleteReminder('${r.id}')">✕</button>
      </div>`;
    el.appendChild(row);
  });
}

function openAddReminder() {
  document.getElementById('rem-modal-title').textContent = 'New Reminder';
  document.getElementById('rem-edit-id').value  = '';
  document.getElementById('rem-title').value    = '';
  document.getElementById('rem-date').value     = today();
  document.getElementById('rem-note').value     = '';
  openModal('modal-reminder');
}

function editReminder(id) {
  const r = S.reminders.find(x => x.id === id); if (!r) return;
  document.getElementById('rem-modal-title').textContent = 'Edit Reminder';
  document.getElementById('rem-edit-id').value = id;
  document.getElementById('rem-title').value   = r.title;
  document.getElementById('rem-date').value    = r.date;
  document.getElementById('rem-note').value    = r.note || '';
  openModal('modal-reminder');
}

function saveReminder() {
  const title = document.getElementById('rem-title').value.trim();
  const date  = document.getElementById('rem-date').value;
  const note  = document.getElementById('rem-note').value.trim();
  if (!title) { showToast('Enter title'); return; }
  if (!date)  { showToast('Pick a date'); return; }
  const eid = document.getElementById('rem-edit-id').value;
  if (eid) {
    const r = S.reminders.find(x => x.id === eid);
    if (r) { r.title=title; r.date=date; r.note=note; }
    showToast('Updated');
  } else {
    S.reminders.push({ id: uid(), title, date, note, done: false });
    showToast('Reminder added');
  }
  persist('reminders');
  closeModal('modal-reminder');
  renderReminders(); renderDashboard();
}

function toggleReminder(id) {
  const r = S.reminders.find(x => x.id === id); if (!r) return;
  r.done = !r.done; persist('reminders');
  renderReminders(); renderDashboard();
  showToast(r.done ? '✓ Done!' : 'Marked open');
}
function deleteReminder(id) {
  S.reminders = S.reminders.filter(x => x.id !== id); persist('reminders');
  renderReminders(); renderDashboard(); showToast('Deleted');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 8. CALENDAR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let calY = new Date().getFullYear(), calM = new Date().getMonth();

function calShift(n) {
  calM += n;
  if (calM > 11) { calM=0; calY++; } else if (calM < 0) { calM=11; calY--; }
  renderCalendar();
}

function renderCalendar() {
  document.getElementById('cal-title').textContent =
    new Date(calY, calM, 1).toLocaleDateString('en-US', {month:'long', year:'numeric'});

  // Build lookup sets for fast access
  const wkDates  = new Set(S.workouts.map(w => w.date));
  const relDates = new Set(S.nofap?.relapses ?? []);
  const remDates = new Set(S.reminders.map(r => r.date));
  const habDates = new Set();
  Object.values(S.habitLogs).forEach(log => Object.keys(log).filter(d => log[d]).forEach(d => habDates.add(d)));

  const todayStr = today();
  const firstDow = new Date(calY, calM, 1).getDay();
  const daysInMonth = new Date(calY, calM+1, 0).getDate();
  const grid = document.getElementById('cal-grid');
  grid.innerHTML = '';

  // Leading empty cells
  for (let i=0; i<firstDow; i++) {
    const e = document.createElement('div'); e.className='cal-cell empty'; grid.appendChild(e);
  }

  for (let d=1; d<=daysInMonth; d++) {
    const ds = `${calY}-${pad(calM+1)}-${pad(d)}`;
    const isToday = ds === todayStr;
    const hasWk   = wkDates.has(ds);
    const hasHab  = habDates.has(ds);
    const hasRem  = remDates.has(ds);
    const hasRel  = relDates.has(ds);
    const hasAny  = hasWk || hasHab || hasRem || hasRel;

    const cell = document.createElement('div');
    cell.className = `cal-cell ${isToday?'today':''} ${hasAny?'has-data':''}`;
    cell.innerHTML = `
      <span class="cal-num">${d}</span>
      <div class="cal-dots">
        ${hasWk  ? '<span class="cdot cdot-a"></span>' : ''}
        ${hasHab ? '<span class="cdot cdot-g"></span>' : ''}
        ${hasRem ? '<span class="cdot cdot-b"></span>' : ''}
        ${hasRel ? '<span class="cdot cdot-r"></span>' : ''}
      </div>`;
    cell.addEventListener('click', () => openCalModal(ds));
    grid.appendChild(cell);
  }
}

function openCalModal(dateStr) {
  document.getElementById('cal-modal-title').textContent = formatDate(dateStr);
  const wk   = S.workouts.find(w => w.date === dateStr);
  const rems = S.reminders.filter(r => r.date === dateStr);
  const isRel = (S.nofap?.relapses ?? []).includes(dateStr);
  const doneHabits = S.habits.filter(h => S.habitLogs[h.id]?.[dateStr]);
  const score = calcDisciplineScore(dateStr);

  let html = `<div class="mono dim" style="font-size:12px;margin-bottom:14px">Discipline Score: <span class="accent">${score}</span></div>`;

  // Workout
  html += `<div style="margin-bottom:14px"><div class="mono dimmer" style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">🏋️ Workout</div>`;
  if (wk) {
    const exList = wk.exercises.map(e=>`${e.name}`).join(', ');
    const dur = wk.endTime ? `${Math.round((wk.endTime-wk.startTime)/60000)}min` : '';
    html += `<div style="font-size:13px;font-weight:600">${wk.name} ${dur?'·'+dur:''}</div><div class="mono dim" style="font-size:11px">${exList}</div>`;
  } else html += `<div class="mono dim" style="font-size:12px">None</div>`;
  html += `</div>`;

  // Habits
  html += `<div style="margin-bottom:14px"><div class="mono dimmer" style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">◎ Habits (${doneHabits.length}/${S.habits.length})</div>`;
  html += doneHabits.length ? doneHabits.map(h=>`<div style="font-size:13px;color:var(--green)">✓ ${h.name}</div>`).join('') : `<div class="mono dim" style="font-size:12px">None</div>`;
  html += `</div>`;

  // Reminders
  if (rems.length) {
    html += `<div style="margin-bottom:14px"><div class="mono dimmer" style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">⏰ Reminders</div>`;
    html += rems.map(r=>`<div style="font-size:13px">${r.done?'✓ ':''}<span style="color:${r.done?'var(--text2)':'var(--text)'}">${r.title}</span></div>`).join('');
    html += `</div>`;
  }

  // NoFap
  if (S.nofap) {
    html += `<div><div class="mono dimmer" style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">💪 NoFap</div>`;
    html += `<div style="font-size:13px;color:${isRel?'var(--red)':'var(--green)'}">${isRel?'⚠ Relapse logged':'✓ Clean day'}</div></div>`;
  }

  document.getElementById('cal-modal-body').innerHTML = html;
  openModal('modal-cal');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 9. NOFAP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function nofapStreak() {
  if (!S.nofap?.startDate) return 0;
  const diff = daysBetween(S.nofap.startDate, today());
  return Math.max(0, diff + 1);
}

function renderNoFap() {
  const el = document.getElementById('nofap-content');
  if (!S.nofap) {
    el.innerHTML = `
      <div class="nf-hero">
        <div style="font-size:52px;margin-bottom:16px">💪</div>
        <div style="font-size:20px;font-weight:800;margin-bottom:8px">Start Your Streak</div>
        <div class="mono dim" style="font-size:12px;margin-bottom:28px;line-height:1.8">Track discipline. Build the man.</div>
        <button class="btn btn-accent" onclick="startNoFap()" style="padding:14px 32px">Begin Today</button>
      </div>`;
    return;
  }

  const streak  = nofapStreak();
  const longest = S.nofap.longestStreak ?? 0;
  const relapses = [...(S.nofap.relapses ?? [])].reverse();
  const pct90 = Math.min(100, Math.round((streak/90)*100));

  el.innerHTML = `
    <div class="nf-hero">
      <div class="nf-big">${streak}</div>
      <div class="nf-sub">DAYS CLEAN · ${pct90}% TO 90 DAY GOAL</div>
      <div class="prog-track mt12" style="width:200px;margin:0 auto">
        <div class="prog-fill prog-accent" style="width:${pct90}%"></div>
      </div>
    </div>

    <div class="nf-stats">
      <div class="nf-stat"><div class="nf-stat-val">${streak}</div><div class="nf-stat-lbl">Current</div></div>
      <div class="nf-stat"><div class="nf-stat-val">${longest}</div><div class="nf-stat-lbl">Longest</div></div>
      <div class="nf-stat"><div class="nf-stat-val">${relapses.length}</div><div class="nf-stat-lbl">Relapses</div></div>
    </div>

    <div style="padding:0 14px;margin-bottom:16px">
      <div class="mono dim" style="font-size:11px;margin-bottom:10px">Started: ${formatDate(S.nofap.startDate)}</div>
      <button class="btn btn-danger btn-full" onclick="openModal('modal-relapse')">Log Relapse</button>
    </div>

    ${relapses.length ? `
      <span class="lbl">Relapse History</span>
      ${relapses.map(d=>`
        <div class="relapse-row">
          <span style="font-size:13px;font-weight:600">${formatDate(d)}</span>
          <span class="relapse-badge">Relapse</span>
        </div>`).join('')}` : ''}`;
}

function startNoFap() {
  S.nofap = { startDate: today(), longestStreak: 1, relapses: [] };
  persist('nofap'); renderNoFap(); renderDashboard();
  showToast('Streak started! 💪');
}

function confirmRelapse() {
  if (!S.nofap) return;
  const streak = nofapStreak();
  if (streak > (S.nofap.longestStreak || 0)) S.nofap.longestStreak = streak;
  S.nofap.relapses.push(today());
  S.nofap.startDate = today();
  persist('nofap');
  closeModal('modal-relapse');
  renderNoFap(); renderDashboard(); renderCalendar();
  showToast('Logged. Reset. Rise again.');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 10. ANALYTICS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderAnalytics() {
  drawVolumeChart();
  drawFreqChart();
  drawDisciplineChart();
  drawHeatmap();
}

/** Draw bar chart on canvas with custom data */
function drawBarChart(canvasId, labels, datasets, opts={}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width  = rect.width * devicePixelRatio;
  canvas.height = parseInt(canvas.parentElement.style.height || '160') * devicePixelRatio;
  canvas.style.height = canvas.parentElement.style.height || '160px';
  const ctx = canvas.getContext('2d');
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const W = rect.width, H = parseInt(canvas.parentElement.style.height || '160');
  const pad = {t:10,r:10,b:28,l:36};
  const cW = W - pad.l - pad.r, cH = H - pad.t - pad.b;
  const maxVal = Math.max(...datasets.flatMap(d=>d.data), 1);
  const gridLines = 4;
  const isDark = !document.body.classList.contains('light');

  ctx.clearRect(0,0,W,H);
  // Grid lines
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 1;
  for (let i=0;i<=gridLines;i++) {
    const y = pad.t + (cH * (1 - i/gridLines));
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l+cW, y); ctx.stroke();
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.35)';
    ctx.font = `${9*devicePixelRatio/devicePixelRatio}px DM Mono, monospace`;
    ctx.textAlign='right';
    ctx.fillText(Math.round(maxVal*i/gridLines), pad.l-4, y+3);
  }

  const barGroup = cW / labels.length;
  const barW = (barGroup / datasets.length) * 0.72;
  const gap = barGroup * 0.1;

  datasets.forEach((ds, di) => {
    ctx.fillStyle = ds.color || 'rgba(200,255,0,0.8)';
    ds.data.forEach((val, li) => {
      const x = pad.l + li*barGroup + di*(barW+gap) + gap;
      const h = cH * (val/maxVal);
      const y = pad.t + cH - h;
      const r = Math.min(3, h/2);
      ctx.beginPath();
      ctx.moveTo(x+r, y); ctx.lineTo(x+barW-r, y);
      ctx.quadraticCurveTo(x+barW, y, x+barW, y+r);
      ctx.lineTo(x+barW, y+h); ctx.lineTo(x, y+h);
      ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y);
      ctx.fill();
    });
  });

  // X labels
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)';
  ctx.font = `9px DM Mono, monospace`; ctx.textAlign='center';
  labels.forEach((lbl, i) => {
    ctx.fillText(lbl, pad.l + i*barGroup + barGroup/2, H-6);
  });
}

function drawLineChart(canvasId, labels, datasets, opts={}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width  = rect.width * devicePixelRatio;
  canvas.height = parseInt(canvas.parentElement.style.height || '140') * devicePixelRatio;
  canvas.style.height = canvas.parentElement.style.height || '140px';
  const ctx = canvas.getContext('2d');
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const W = rect.width, H = parseInt(canvas.parentElement.style.height || '140');
  const pad = {t:8,r:10,b:24,l:36};
  const cW = W-pad.l-pad.r, cH = H-pad.t-pad.b;
  const allVals = datasets.flatMap(d=>d.data.filter(v=>v!=null));
  const maxVal = Math.max(...allVals, 1);
  const minVal = Math.min(...allVals, 0);
  const range = maxVal - minVal || 1;
  const isDark = !document.body.classList.contains('light');
  const n = labels.length;

  ctx.clearRect(0,0,W,H);
  // Grid
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
  for (let i=0;i<=3;i++) {
    const y = pad.t + cH*(1-i/3);
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(pad.l+cW,y); ctx.stroke();
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.4)';
    ctx.font='9px DM Mono,monospace'; ctx.textAlign='right';
    ctx.fillText((minVal + range*i/3).toFixed(1), pad.l-4, y+3);
  }

  datasets.forEach(ds => {
    const pts = ds.data.map((v,i) => v!=null ? {
      x: pad.l + (n>1 ? i*cW/(n-1) : cW/2),
      y: pad.t + cH*(1-(v-minVal)/range)
    } : null).filter(Boolean);
    if (pts.length < 2) return;

    // Gradient fill
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t+cH);
    grad.addColorStop(0, ds.color.replace(')',',0.3)').replace('rgb','rgba'));
    grad.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pad.t+cH);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length-1].x, pad.t+cH);
    ctx.closePath(); ctx.fillStyle=grad; ctx.fill();

    // Line
    ctx.beginPath(); ctx.strokeStyle=ds.color; ctx.lineWidth=2; ctx.lineJoin='round';
    pts.forEach((p,i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
    ctx.stroke();

    // Dots
    pts.forEach(p => {
      ctx.beginPath(); ctx.arc(p.x,p.y,3,0,Math.PI*2);
      ctx.fillStyle=ds.color; ctx.fill();
    });
  });

  // X labels
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)';
  ctx.font='9px DM Mono,monospace'; ctx.textAlign='center';
  labels.forEach((l,i)=>{
    if(n<=10||i%(Math.ceil(n/10))===0)
      ctx.fillText(l, pad.l+(n>1?i*cW/(n-1):cW/2), H-4);
  });
}

// ── Weekly Volume by Muscle ──────────────────

function drawVolumeChart() {
  const muscles = ['chest','back','shoulders','biceps','triceps','legs','core'];
  const colors  = ['rgba(200,255,0,.8)','rgba(77,163,255,.8)','rgba(57,217,138,.8)',
                   'rgba(255,159,66,.8)','rgba(176,106,255,.8)','rgba(255,92,92,.8)','rgba(255,255,255,.4)'];
  const labels = ['This Week'];

  // Get start of current week (Sunday)
  const now = new Date(); const day = now.getDay();
  const weekStart = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()-day));
  const weekEnd   = today();

  const weekWorkouts = S.workouts.filter(w => w.date >= weekStart && w.date <= weekEnd);

  const datasets = muscles.map((m, mi) => {
    const vol = weekWorkouts.reduce((sum, wk) => {
      return sum + wk.exercises
        .filter(ex => ex.muscle === m)
        .reduce((s2, ex) => s2 + ex.sets.filter(st=>st.done).reduce((s3,st)=>s3+(parseFloat(st.weight)||0)*(parseFloat(st.reps)||0),0), 0);
    }, 0);
    return { data: [vol], color: colors[mi], label: m };
  });

  // Combine into grouped bars: one bar per muscle
  const data = datasets.map(d => d.data[0]);
  const total = data.reduce((a,b)=>a+b,0);

  // Render as horizontal bar list since data is single-week
  const canvas = document.getElementById('chart-volume');
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width  = rect.width * devicePixelRatio;
  canvas.height = 160 * devicePixelRatio;
  canvas.style.height = '160px';
  const ctx = canvas.getContext('2d');
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const W = rect.width, H = 160;
  const isDark = !document.body.classList.contains('light');
  const maxV = Math.max(...data, 1);
  const bH = 14, gap = 6;
  const lblW = 72, barArea = W - lblW - 16;

  ctx.clearRect(0,0,W,H);
  muscles.forEach((m, i) => {
    const y = i*(bH+gap)+8;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.beginPath(); ctx.roundRect(lblW, y, barArea, bH, 4); ctx.fill();
    const bW = barArea * (data[i]/maxV);
    ctx.fillStyle = colors[i];
    ctx.beginPath(); ctx.roundRect(lblW, y, bW, bH, 4); ctx.fill();
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
    ctx.font = '10px DM Mono,monospace'; ctx.textAlign='right';
    ctx.fillText(m, lblW-6, y+bH-2);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)';
    ctx.textAlign='left';
    ctx.fillText(data[i] > 0 ? Math.round(data[i])+'kg' : '—', lblW+bW+4, y+bH-2);
  });
}

// ── Workout Frequency ────────────────────────

function drawFreqChart() {
  // Last 8 weeks
  const weeks = [];
  const now = new Date();
  for (let w=7; w>=0; w--) {
    const d = new Date(now); d.setDate(d.getDate() - w*7);
    const start = isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate()-d.getDay()));
    const end   = isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate()-d.getDay()+6));
    const count = S.workouts.filter(wk => wk.date >= start && wk.date <= end).length;
    const lbl = `W${isoWeek(d).split('-')[1]}`;
    weeks.push({ lbl, count });
  }
  drawBarChart('chart-freq',
    weeks.map(w=>w.lbl),
    [{ data: weeks.map(w=>w.count), color:'rgba(200,255,0,0.75)' }]
  );
}

// ── Discipline Score chart (last 14 days) ────

function drawDisciplineChart() {
  const days = [];
  for (let i=13; i>=0; i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    const ds = isoDate(d);
    days.push({ lbl: `${d.getMonth()+1}/${d.getDate()}`, score: calcDisciplineScore(ds) });
  }
  drawLineChart('chart-discipline',
    days.map(d=>d.lbl),
    [{ data: days.map(d=>d.score), color:'rgba(200,255,0,1)' }]
  );
}

// ── Heatmap (84 days = 12 weeks) ────────────

function drawHeatmap() {
  const wrap = document.getElementById('heatmap-wrap');
  if (!wrap) return;
  wrap.innerHTML = '';
  const wkSet = new Set(S.workouts.map(w=>w.date));
  for (let i=83; i>=0; i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    const ds = isoDate(d);
    const inWk = wkSet.has(ds);
    const habits = S.habits;
    const doneH = habits.filter(h=>S.habitLogs[h.id]?.[ds]).length;
    const pctH  = habits.length ? doneH/habits.length : 0;
    const level = inWk ? 4 : pctH >= .75 ? 3 : pctH >= .5 ? 2 : pctH > 0 ? 1 : 0;
    const cell = document.createElement('div');
    cell.className = `hm-cell hm-${level}`;
    cell.title = ds;
    wrap.appendChild(cell);
  }
}

// ── 1RM Calculator ──────────────────────────

function calc1RM() {
  const wt   = parseFloat(document.getElementById('orm-wt').value);
  const reps = parseInt(document.getElementById('orm-reps').value);
  const ex   = document.getElementById('orm-ex').value.trim() || 'Exercise';
  if (!wt || !reps) { showToast('Enter weight and reps'); return; }
  // Epley formula
  const orm = wt * (1 + reps/30);
  document.getElementById('orm-result').textContent =
    `${ex}: ~${orm.toFixed(1)} kg (${(orm*2.205).toFixed(1)} lbs)`;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 11. BODY METRICS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderMetrics() {
  const last = S.metrics[S.metrics.length - 1];
  const el = document.getElementById('metrics-summary');
  el.innerHTML = last ? `
    <div class="metric-card"><div class="metric-val accent">${last.weight??'—'}</div><div class="metric-lbl">Weight kg</div></div>
    <div class="metric-card"><div class="metric-val blue">${last.bf??'—'}${last.bf?'%':''}</div><div class="metric-lbl">Body Fat</div></div>
    <div class="metric-card"><div class="metric-val green">${last.sleep??'—'}</div><div class="metric-lbl">Sleep hrs</div></div>
    <div class="metric-card"><div class="metric-val orange">${last.mood??'—'}/5</div><div class="metric-lbl">Mood</div></div>` :
    `<div class="metric-card" style="grid-column:1/-1;text-align:center"><div class="mono dim" style="font-size:12px">No data yet · tap ＋ Log</div></div>`;

  // Weight trend
  drawMetricLine('chart-weight', S.metrics.slice(-14), m=>m.weight, 'rgba(200,255,0,1)', 'Weight');
  // Sleep + mood
  const sleepData  = S.metrics.slice(-14).map(m=>m.sleep);
  const moodData   = S.metrics.slice(-14).map(m=>m.mood?m.mood*2:null); // scale mood to hrs range
  const metLbls    = S.metrics.slice(-14).map(m=>m.date.slice(5));
  drawLineChart('chart-sleep', metLbls, [
    { data: sleepData, color:'rgba(77,163,255,1)' },
    { data: moodData,  color:'rgba(255,159,66,0.7)' },
  ]);

  // Log list
  const logEl = document.getElementById('metrics-log');
  logEl.innerHTML = '';
  [...S.metrics].reverse().slice(0,20).forEach(m => {
    const row = document.createElement('div');
    row.className = 'log-row';
    row.innerHTML = `
      <span class="log-date">${formatRelDate(m.date)}</span>
      <div class="log-vals">
        ${m.weight!=null?`<span class="log-val accent">${m.weight}kg</span>`:''}
        ${m.bf!=null?`<span class="log-val blue">${m.bf}%</span>`:''}
        ${m.sleep!=null?`<span class="log-val green">${m.sleep}h</span>`:''}
        ${m.mood!=null?`<span class="log-val orange">${m.mood}⭐</span>`:''}
      </div>
      <button class="btn btn-ghost btn-sm btn-icon" style="font-size:12px;color:var(--red)" onclick="deleteMetric('${m.id}')">✕</button>`;
    logEl.appendChild(row);
  });
}

function drawMetricLine(id, data, getter, color, label) {
  const vals  = data.map(getter);
  const lbls  = data.map(m=>m.date.slice(5));
  drawLineChart(id, lbls, [{ data: vals, color }]);
}

function saveMetric() {
  const w = parseFloat(document.getElementById('met-weight').value) || null;
  const b = parseFloat(document.getElementById('met-bf').value)     || null;
  const sl = parseFloat(document.getElementById('met-sleep').value) || null;
  const mo = parseInt(document.getElementById('met-mood').value)    || null;
  if (!w && !b && !sl && !mo) { showToast('Enter at least one value'); return; }
  const t = today();
  // Update today's entry if exists
  const existing = S.metrics.find(m => m.date === t);
  if (existing) {
    if (w!=null) existing.weight=w; if (b!=null) existing.bf=b;
    if (sl!=null) existing.sleep=sl; if (mo!=null) existing.mood=mo;
  } else {
    S.metrics.push({ id:uid(), date:t, weight:w, bf:b, sleep:sl, mood:mo });
  }
  persist('metrics');
  closeModal('modal-metric');
  renderMetrics(); renderDashboard();
  showToast('Metrics logged');
}

function deleteMetric(id) {
  S.metrics = S.metrics.filter(m => m.id !== id); persist('metrics');
  renderMetrics(); renderDashboard();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 12. GOALS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderGoals() {
  const el = document.getElementById('goals-content');
  el.innerHTML = '';
  if (!S.goals.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">🎯</div><p>Add your first goal above</p></div>`; return;
  }
  S.goals.forEach(g => {
    const current = getGoalCurrent(g);
    const pct = Math.min(100, Math.round((current/g.target)*100));
    const remaining = Math.max(0, g.target - current);
    const row = document.createElement('div');
    row.className = 'goal-row';
    row.innerHTML = `
      <div class="row sb mb8">
        <div class="goal-title">${g.title}</div>
        <div class="row gap8">
          <span class="mono" style="font-size:12px;color:var(--accent)">${pct}%</span>
          <button class="btn btn-ghost btn-sm btn-icon" style="font-size:12px;color:var(--red)" onclick="deleteGoal('${g.id}')">✕</button>
        </div>
      </div>
      <div class="goal-meta">${g.type.toUpperCase()} · ${current} / ${g.target} ${g.unit} · ${remaining} ${g.unit} to go</div>
      <div class="prog-track"><div class="prog-fill ${pct>=100?'prog-green':'prog-accent'}" style="width:${pct}%"></div></div>`;
    el.appendChild(row);
  });
}

/** Dynamically compute current value from real data */
function getGoalCurrent(g) {
  if (g.type === 'strength') return g.current || 0;
  if (g.type === 'habit') {
    const maxStreak = S.habits.reduce((m, h) => Math.max(m, calcHabitStreak(h.id)), 0);
    return maxStreak;
  }
  if (g.type === 'nofap')  return nofapStreak();
  if (g.type === 'body') {
    const last = S.metrics[S.metrics.length-1];
    return last?.weight ?? g.current ?? 0;
  }
  return g.current || 0;
}

function saveGoal() {
  const title   = document.getElementById('goal-title').value.trim();
  const type    = document.getElementById('goal-type').value;
  const target  = parseFloat(document.getElementById('goal-target').value);
  const current = parseFloat(document.getElementById('goal-current').value) || 0;
  const unit    = document.getElementById('goal-unit').value.trim() || '';
  if (!title || !target) { showToast('Enter title and target'); return; }
  S.goals.push({ id:uid(), title, type, target, current, unit });
  persist('goals');
  closeModal('modal-goal');
  renderGoals();
  showToast('Goal added');
}
function deleteGoal(id) {
  S.goals = S.goals.filter(g=>g.id!==id); persist('goals'); renderGoals();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 13. FOCUS MODE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let focusInterval = null;
let focusStartTime = null;
let restMode = false;
let restEnd = null;

function openFocusMode() {
  const scr = document.getElementById('focus-screen');
  scr.classList.add('open');
  focusStartTime = Date.now();
  restMode = false;
  document.getElementById('focus-label').textContent = 'WORKOUT';
  document.getElementById('focus-ring-fill').style.strokeDashoffset = '628';
  if (S.activeWk) {
    const ex = S.activeWk.exercises[0];
    document.getElementById('focus-ex-name').textContent = ex ? ex.name : '—';
    document.getElementById('focus-set-info').textContent = ex ? `${ex.sets.length} sets` : '—';
  }
  clearInterval(focusInterval);
  focusInterval = setInterval(focusTick, 1000);
}

function closeFocusMode() {
  document.getElementById('focus-screen').classList.remove('open');
  clearInterval(focusInterval); focusInterval=null;
}

function focusTick() {
  const now = Date.now();
  if (restMode) {
    const rem = Math.max(0, Math.ceil((restEnd - now) / 1000));
    document.getElementById('focus-time').textContent = fmtTime(rem);
    document.getElementById('focus-label').textContent = 'REST';
    const totalRest = (restEnd - focusStartTime) / 1000;
    const pct = 1 - (rem / totalRest);
    const offset = 628 * (1 - pct);
    document.getElementById('focus-ring-fill').style.strokeDashoffset = offset;
    if (rem <= 0) { restMode=false; document.getElementById('focus-label').textContent='WORKOUT'; }
  } else {
    const elapsed = Math.floor((now - focusStartTime) / 1000);
    document.getElementById('focus-time').textContent = fmtTime(elapsed);
    document.getElementById('focus-label').textContent = 'WORKOUT';
    document.getElementById('focus-ring-fill').style.strokeDashoffset = '628';
  }
}

function focusRestTimer(secs) {
  restMode = true;
  focusStartTime = Date.now();
  restEnd = Date.now() + secs * 1000;
}

function fmtTime(s) { return `${pad(Math.floor(s/60))}:${pad(s%60)}`; }

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 14. HISTORY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderHistory() {
  const el = document.getElementById('history-content');
  el.innerHTML = '';
  if (!S.workouts.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📋</div><p>No workouts yet</p></div>`; return;
  }
  S.workouts.forEach(w => {
    const dur = w.endTime ? Math.round((w.endTime-w.startTime)/60000) : null;
    const exs = w.exercises.map(e=>`${e.name} (${e.sets.filter(s=>s.done).length}/${e.sets.length})`).join(' · ');
    const row = document.createElement('div');
    row.className = 'hist-row';
    row.innerHTML = `
      <div class="hist-date">${formatRelDate(w.date)}</div>
      <div class="hist-name">${w.name}${dur?` <span class="mono dim" style="font-size:12px;font-weight:400">· ${dur}min</span>`:''}</div>
      <div class="hist-meta">${exs||'No exercises'}</div>`;
    el.appendChild(row);
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 15. SETTINGS & EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderSettings() {
  document.getElementById('set-theme').checked    = S.settings.dark;
  document.getElementById('set-hardmode').checked = S.settings.hardMode;
  document.getElementById('theme-toggle').textContent = S.settings.dark ? '🌙' : '☀️';
  const ref = S.reflection[isoWeek()];
  document.getElementById('reflection-text').value = ref || '';
}

function toggleTheme() {
  S.settings.dark = !S.settings.dark;
  applyTheme();
  persist('settings');
  if (document.getElementById('set-theme')) document.getElementById('set-theme').checked = S.settings.dark;
  document.getElementById('theme-toggle').textContent = S.settings.dark ? '🌙' : '☀️';
}

function applyTheme() {
  document.body.classList.toggle('light', !S.settings.dark);
}

function toggleHardMode() {
  S.settings.hardMode = !S.settings.hardMode;
  persist('settings');
  showToast(`Hard Mode ${S.settings.hardMode?'ON ⚔':'OFF'}`);
}

function saveReflection() {
  const text = document.getElementById('reflection-text').value.trim();
  S.reflection[isoWeek()] = text;
  persist('reflection');
  closeModal('modal-reflection');
  showToast('Reflection saved');
}

function exportWeeklySummary() {
  const todayStr = today();
  const now = new Date();
  const weekStart = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()-now.getDay()));
  const workoutsThisWeek = S.workouts.filter(w => w.date >= weekStart);
  const habits = S.habits;
  const doneH  = habits.filter(h => S.habitLogs[h.id]?.[todayStr]).length;
  const nfStr  = nofapStreak();
  const score  = calcDisciplineScore(todayStr);
  const ref    = S.reflection[isoWeek()] || '(no reflection)';

  const lines = [
    `ASCEND PRO — Weekly Summary`,
    `Generated: ${new Date().toLocaleDateString('en-US', {weekday:'long',month:'long',day:'numeric',year:'numeric'})}`,
    ``,
    `── DISCIPLINE SCORE ─────────────────`,
    `Today's Score: ${score}/100`,
    ``,
    `── WORKOUTS ──────────────────────────`,
    `This week: ${workoutsThisWeek.length} session(s)`,
    ...workoutsThisWeek.map(w => {
      const dur = w.endTime ? Math.round((w.endTime-w.startTime)/60000)+'min' : '';
      return `  · ${w.name} ${dur} (${w.date})`;
    }),
    ``,
    `── HABITS ────────────────────────────`,
    `Today: ${doneH}/${habits.length} complete`,
    ...habits.map(h => {
      const streak = calcHabitStreak(h.id);
      const done   = S.habitLogs[h.id]?.[todayStr] ? '✓' : '✗';
      return `  ${done} ${h.name} — streak: ${streak}d`;
    }),
    ``,
    `── NOFAP ─────────────────────────────`,
    S.nofap ? `Current streak: ${nfStr}d | Longest: ${S.nofap.longestStreak}d` : 'Not started',
    ``,
    `── BODY METRICS ──────────────────────`,
    ...(S.metrics.slice(-3).map(m=>`  ${m.date}: ${m.weight??''}kg BF:${m.bf??''}% Sleep:${m.sleep??''}h Mood:${m.mood??''}/5`)),
    ``,
    `── REFLECTION ────────────────────────`,
    ref,
    ``,
    `────────────────────────────────────`,
    `Ascend Pro · Personal Performance OS`,
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `ascend-summary-${todayStr}.txt`;
  a.click(); URL.revokeObjectURL(url);
  showToast('Summary exported 📤');
}

function clearAllData() {
  if (!confirm('Delete ALL data? This cannot be undone.')) return;
  Object.values(STORE).forEach(k => localStorage.removeItem(k));
  location.reload();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODAL HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function openModal(id) { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 16. INIT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  applyTheme();

  // Wire nav tabs
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });

  // Close modals on backdrop click
  document.querySelectorAll('.modal-backdrop').forEach(bd => {
    bd.addEventListener('click', e => { if (e.target===bd) bd.classList.remove('open'); });
  });

  // Keyboard shortcuts in modals
  const shortcuts = [
    ['wk-name',    createWorkout],
    ['hab-name',   addHabit],
    ['rem-title',  saveReminder],
    ['goal-title', saveGoal],
  ];
  shortcuts.forEach(([id, fn]) => {
    document.getElementById(id)?.addEventListener('keydown', e => { if(e.key==='Enter') fn(); });
  });

  // Open reminder modal from button (override inline onclick that calls wrong fn)
  document.querySelector('[onclick="openModal(\'modal-reminder\')"]')?.addEventListener('click', () => {
    document.getElementById('rem-modal-title').textContent = 'New Reminder';
    document.getElementById('rem-edit-id').value  = '';
    document.getElementById('rem-title').value    = '';
    document.getElementById('rem-date').value     = today();
    document.getElementById('rem-note').value     = '';
  });

  // Initial render
  navigate('dashboard');

  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
  }
});
