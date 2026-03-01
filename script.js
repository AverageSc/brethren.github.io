// =============================================
// ASCEND v2 — Gym, Habit, Calendar, Reminder, NoFap
// Pure vanilla JS · localStorage persistence
// =============================================

// ══════════════════════════════════════
// STORAGE KEYS
// ══════════════════════════════════════

const KEYS = {
  workouts:   'ascend_workouts',
  habits:     'ascend_habits',
  habitLogs:  'ascend_habitLogs',
  reminders:  'ascend_reminders',
  nofap:      'ascend_nofap',
};

// ══════════════════════════════════════
// APP STATE
// ══════════════════════════════════════

let state = {
  workouts:      [],    // completed workout sessions
  habits:        [],    // habit definitions
  habitLogs:     {},    // { habitId: { 'YYYY-MM-DD': true } }
  reminders:     [],    // reminder objects
  nofap:         null,  // { startDate, longestStreak, relapses: ['YYYY-MM-DD'] }
  activeWorkout: null,  // in-progress workout (not persisted)
};

// Calendar view state
let calYear  = new Date().getFullYear();
let calMonth = new Date().getMonth(); // 0-indexed

// Reminder filter state
let reminderFilter = 'today';

// ══════════════════════════════════════
// LOAD / SAVE
// ══════════════════════════════════════

function load() {
  state.workouts  = JSON.parse(localStorage.getItem(KEYS.workouts)  || '[]');
  state.habits    = JSON.parse(localStorage.getItem(KEYS.habits)    || '[]');
  state.habitLogs = JSON.parse(localStorage.getItem(KEYS.habitLogs) || '{}');
  state.reminders = JSON.parse(localStorage.getItem(KEYS.reminders) || '[]');
  state.nofap     = JSON.parse(localStorage.getItem(KEYS.nofap)     || 'null');
}

function save(key) {
  if (key === 'workouts')  localStorage.setItem(KEYS.workouts,  JSON.stringify(state.workouts));
  if (key === 'habits')    localStorage.setItem(KEYS.habits,    JSON.stringify(state.habits));
  if (key === 'habitLogs') localStorage.setItem(KEYS.habitLogs, JSON.stringify(state.habitLogs));
  if (key === 'reminders') localStorage.setItem(KEYS.reminders, JSON.stringify(state.reminders));
  if (key === 'nofap')     localStorage.setItem(KEYS.nofap,     JSON.stringify(state.nofap));
}

// ══════════════════════════════════════
// SHARED HELPERS
// ══════════════════════════════════════

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

/** Returns today as YYYY-MM-DD in local time */
function today() {
  const d = new Date();
  return isoDate(d);
}

/** Format a Date object as YYYY-MM-DD */
function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

/** Human-readable date from YYYY-MM-DD string */
function formatDate(dateStr) {
  // Parse as local date to avoid timezone shift
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m-1, d).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
}

/** Relative label: Today / Yesterday / date */
function formatRelDate(dateStr) {
  const todayStr = today();
  if (dateStr === todayStr) return 'Today';
  const [y, m, d]   = dateStr.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const diff = (new Date(ty,tm-1,td) - new Date(y,m-1,d)) / 86400000;
  if (diff === 1) return 'Yesterday';
  return formatDate(dateStr);
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ══════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════

let currentPage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const pageEl  = document.getElementById(`page-${page}`);
  const navBtn  = document.querySelector(`.nav-btn[data-page="${page}"]`);
  if (pageEl)  pageEl.classList.add('active');
  if (navBtn)  navBtn.classList.add('active');
  currentPage = page;
  renderPage(page);
}

function renderPage(page) {
  if (page === 'dashboard') renderDashboard();
  if (page === 'workouts')  renderWorkouts();
  if (page === 'habits')    renderHabits();
  if (page === 'calendar')  renderCalendar();
  if (page === 'reminders') renderReminders();
  if (page === 'nofap')     renderNoFap();
  if (page === 'history')   renderHistory();
}

// ══════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════

function renderDashboard() {
  const todayStr = today();
  const hour     = new Date().getHours();
  const greet    = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  // Habits
  const habits        = state.habits;
  const completedToday = habits.filter(h => state.habitLogs[h.id]?.[todayStr]).length;
  const pct           = habits.length ? Math.round((completedToday / habits.length) * 100) : 0;
  const maxHabitStreak = habits.reduce((m, h) => Math.max(m, calcStreak(h.id)), 0);

  // NoFap
  const nfStreak = nofapCurrentStreak();
  const nfLongest = state.nofap?.longestStreak ?? 0;

  document.getElementById('dash-greeting').textContent        = greet;
  document.getElementById('dash-total-workouts').textContent  = state.workouts.length;
  document.getElementById('dash-max-streak').textContent      = maxHabitStreak;
  document.getElementById('dash-habit-bar').style.width       = pct + '%';
  document.getElementById('dash-habit-pct').textContent       = pct + '%';
  document.getElementById('dash-habit-label').textContent     =
    habits.length ? `${completedToday} of ${habits.length} habits done` : 'No habits yet';

  // NoFap card
  const nfStreakEl  = document.getElementById('dash-nofap-streak');
  const nfLabelEl   = document.getElementById('dash-nofap-label');
  const nfLongestEl = document.getElementById('dash-nofap-longest');
  if (state.nofap) {
    nfStreakEl.textContent  = `${nfStreak}d`;
    nfLabelEl.textContent   = nfStreak === 1 ? '1 day clean · keep going' : `${nfStreak} days clean · tap to manage`;
    nfLongestEl.textContent = `${nfLongest}d`;
  } else {
    nfStreakEl.textContent  = '—';
    nfLabelEl.textContent   = 'Not started · tap to begin';
    nfLongestEl.textContent = '—';
  }

  // Today's reminders (incomplete only)
  const todayReminders = state.reminders.filter(r => r.date === todayStr && !r.done);
  const remEl = document.getElementById('dash-reminders');
  if (todayReminders.length) {
    remEl.innerHTML = todayReminders.map(r => `
      <div class="card-sm" style="margin-bottom:8px" onclick="navigate('reminders')">
        <div style="font-size:14px;font-weight:500">⏰ ${r.title}</div>
        ${r.note ? `<div style="font-size:12px;color:var(--text-2);margin-top:3px">${r.note}</div>` : ''}
      </div>`).join('');
  } else {
    remEl.innerHTML = `<div class="card-sm" style="text-align:center;color:var(--text-3);font-size:13px;padding:14px">All clear for today</div>`;
  }

  // Today's workout preview
  const todayWorkout = state.workouts.find(w => w.date === todayStr);
  const previewEl    = document.getElementById('dash-workout-preview');
  if (state.activeWorkout) {
    previewEl.innerHTML = `
      <div class="active-pill" style="margin:0 0 10px"><div class="pulse"></div> Workout in progress</div>
      <div class="card-sm">
        <div class="row-space">
          <div>
            <div style="font-weight:600;font-size:15px">${state.activeWorkout.name}</div>
            <div style="font-size:12px;color:var(--text-2);margin-top:2px">${state.activeWorkout.exercises.length} exercise(s)</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="navigate('workouts')">Continue →</button>
        </div>
      </div>`;
  } else if (todayWorkout) {
    previewEl.innerHTML = `
      <div class="card-sm">
        <div style="font-weight:600;font-size:15px;margin-bottom:4px">✓ ${todayWorkout.name}</div>
        <div style="font-size:12px;color:var(--text-2)">${todayWorkout.exercises.length} exercises · Completed today</div>
      </div>`;
  } else {
    previewEl.innerHTML = `
      <div class="card-sm" style="text-align:center;padding:24px">
        <div style="font-size:24px;margin-bottom:8px">🏋️</div>
        <div style="font-size:14px;color:var(--text-2);margin-bottom:14px">No workout logged today</div>
        <button class="btn btn-primary btn-sm" onclick="navigate('workouts');openNewWorkoutModal()">Start Workout</button>
      </div>`;
  }
}

// ══════════════════════════════════════
// WORKOUTS
// ══════════════════════════════════════

function renderWorkouts() {
  const container = document.getElementById('workouts-list');
  container.innerHTML = '';
  if (state.activeWorkout) {
    renderActiveWorkout(container);
  } else {
    container.innerHTML = `
      <div style="padding:0 16px 16px">
        <button class="btn btn-primary btn-full" onclick="openNewWorkoutModal()">＋ Start New Workout</button>
      </div>`;
  }
}

function renderActiveWorkout(container) {
  const w = state.activeWorkout;

  const exerciseHTML = w.exercises.map((ex, ei) => `
    <div class="exercise-item" id="ex-${ei}">
      <div class="exercise-name-row">
        <div class="exercise-title">${ex.name}</div>
        <button class="btn btn-ghost btn-sm" onclick="removeExercise(${ei})">✕</button>
      </div>
      <div class="sets-list" id="sets-${ei}">
        ${ex.sets.map((s, si) => `
          <div class="set-row">
            <span class="set-label">S${si+1}</span>
            <input class="set-input" type="number" placeholder="kg"   value="${s.weight||''}" onchange="updateSet(${ei},${si},'weight',this.value)" inputmode="decimal">
            <input class="set-input" type="number" placeholder="reps" value="${s.reps||''}"   onchange="updateSet(${ei},${si},'reps',this.value)"   inputmode="numeric">
            <button class="set-check ${s.done?'done':''}" onclick="toggleSet(${ei},${si})">✓</button>
          </div>`).join('')}
      </div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn btn-secondary btn-sm" onclick="addSet(${ei})">＋ Set</button>
        <button class="btn btn-ghost btn-sm"     onclick="removeLastSet(${ei})">− Set</button>
      </div>
    </div>`).join('');

  container.innerHTML = `
    <div class="active-pill"><div class="pulse"></div> Active Workout</div>
    <div class="card" style="margin-bottom:12px">
      <div class="row-space" style="margin-bottom:2px">
        <div style="font-size:18px;font-weight:700">${w.name}</div>
        <div style="font-size:12px;color:var(--text-2)">${w.exercises.length} exercises</div>
      </div>
      <div style="font-size:12px;color:var(--text-3)">
        Started ${new Date(w.startTime).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
      </div>
    </div>
    <div style="padding:0 16px">${exerciseHTML}</div>
    <div style="padding:0 16px">
      <button class="btn btn-secondary btn-full mt-8" onclick="openAddExerciseModal()" style="margin-bottom:10px">＋ Add Exercise</button>
      <button class="btn btn-primary btn-full" onclick="finishWorkout()">Finish Workout</button>
      <button class="btn btn-ghost btn-full btn-sm" onclick="discardWorkout()" style="margin-top:8px;color:var(--text-3)">Discard</button>
    </div>`;
}

function openNewWorkoutModal() {
  document.getElementById('new-workout-name').value = '';
  openModal('modal-new-workout');
}

function createWorkout() {
  const name = document.getElementById('new-workout-name').value.trim() || 'Workout';
  state.activeWorkout = { id: uid(), name, date: today(), startTime: Date.now(), exercises: [] };
  closeModal('modal-new-workout');
  navigate('workouts');
  showToast('Workout started!');
}

function openAddExerciseModal() {
  document.getElementById('ex-name-input').value   = '';
  document.getElementById('ex-sets-input').value   = '3';
  document.getElementById('ex-reps-input').value   = '10';
  document.getElementById('ex-weight-input').value = '';
  openModal('modal-add-exercise');
}

function addExercise() {
  const name = document.getElementById('ex-name-input').value.trim();
  if (!name) { showToast('Enter exercise name'); return; }
  const numSets     = parseInt(document.getElementById('ex-sets-input').value) || 3;
  const defaultReps = document.getElementById('ex-reps-input').value;
  const defaultWt   = document.getElementById('ex-weight-input').value;
  const sets        = Array.from({length: numSets}, () => ({ reps: defaultReps, weight: defaultWt, done: false }));
  state.activeWorkout.exercises.push({ name, sets });
  closeModal('modal-add-exercise');
  renderWorkouts();
  showToast(`${name} added`);
}

function removeExercise(idx) {
  state.activeWorkout.exercises.splice(idx, 1);
  renderWorkouts();
}

function addSet(exIdx) {
  const ex   = state.activeWorkout.exercises[exIdx];
  const last = ex.sets[ex.sets.length - 1] || {};
  ex.sets.push({ reps: last.reps || '', weight: last.weight || '', done: false });
  renderWorkouts();
}

function removeLastSet(exIdx) {
  const ex = state.activeWorkout.exercises[exIdx];
  if (ex.sets.length > 1) { ex.sets.pop(); renderWorkouts(); }
}

function updateSet(exIdx, setIdx, field, val) {
  state.activeWorkout.exercises[exIdx].sets[setIdx][field] = val;
}

function toggleSet(exIdx, setIdx) {
  const s = state.activeWorkout.exercises[exIdx].sets[setIdx];
  s.done  = !s.done;
  const btn = document.querySelectorAll(`#ex-${exIdx} .set-check`)[setIdx];
  if (btn) btn.classList.toggle('done', s.done);
}

function finishWorkout() {
  if (!state.activeWorkout.exercises.length) { showToast('Add at least one exercise'); return; }
  state.workouts.unshift({ ...state.activeWorkout, endTime: Date.now() });
  save('workouts');
  state.activeWorkout = null;
  showToast('Workout saved! 🎉');
  renderWorkouts();
  renderDashboard();
}

function discardWorkout() {
  if (!confirm('Discard this workout?')) return;
  state.activeWorkout = null;
  renderWorkouts();
}

// ══════════════════════════════════════
// HABITS
// ══════════════════════════════════════

/** Current consecutive streak (counting from today backwards) */
function calcStreak(habitId) {
  const logs = state.habitLogs[habitId] || {};
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = isoDate(d);
    if (logs[key]) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}

/** All-time longest streak */
function calcLongestStreak(habitId) {
  const logs  = state.habitLogs[habitId] || {};
  const dates = Object.keys(logs).filter(k => logs[k]).sort();
  let longest = 0, current = 0, prev = null;
  for (const d of dates) {
    if (prev) {
      const [py,pm,pd] = prev.split('-').map(Number);
      const [cy,cm,cd] = d.split('-').map(Number);
      const diff = (new Date(cy,cm-1,cd) - new Date(py,pm-1,pd)) / 86400000;
      current = diff === 1 ? current + 1 : 1;
    } else { current = 1; }
    longest = Math.max(longest, current);
    prev = d;
  }
  return longest;
}

function renderHabits() {
  const todayStr = today();
  const container = document.getElementById('habits-list');
  container.innerHTML = '';

  if (!state.habits.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><p>Add your first habit below</p></div>`;
    return;
  }

  state.habits.forEach(h => {
    const done    = !!state.habitLogs[h.id]?.[todayStr];
    const streak  = calcStreak(h.id);
    const longest = calcLongestStreak(h.id);

    const el = document.createElement('div');
    el.className = `habit-item ${done ? 'completed' : ''}`;
    el.innerHTML = `
      <div class="habit-check-circle">${done ? '✓' : ''}</div>
      <div class="habit-info">
        <div class="habit-name">${h.name}</div>
        <div class="habit-streak">Longest: ${longest} day${longest !== 1 ? 's' : ''}</div>
      </div>
      <div class="habit-meta">
        <div class="streak-badge">🔥 ${streak}</div>
      </div>`;

    el.addEventListener('click', () => toggleHabit(h.id));

    // Long press → delete
    let pressTimer;
    el.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => showDeleteHabit(h.id, h.name), 600); });
    el.addEventListener('pointerup',   () => clearTimeout(pressTimer));
    el.addEventListener('pointercancel', () => clearTimeout(pressTimer));

    container.appendChild(el);
  });
}

function toggleHabit(habitId) {
  const todayStr = today();
  if (!state.habitLogs[habitId]) state.habitLogs[habitId] = {};
  const done = state.habitLogs[habitId][todayStr];
  state.habitLogs[habitId][todayStr] = !done;
  save('habitLogs');
  renderHabits();
  renderDashboard();
  showToast(done ? 'Unmarked' : '✓ Nice work!');
}

function showDeleteHabit(id, name) {
  if (!confirm(`Delete habit "${name}"?`)) return;
  state.habits = state.habits.filter(h => h.id !== id);
  delete state.habitLogs[id];
  save('habits');
  save('habitLogs');
  renderHabits();
  renderDashboard();
  showToast('Habit deleted');
}

function openAddHabitModal() {
  document.getElementById('habit-name-input').value = '';
  openModal('modal-add-habit');
}

function addHabit() {
  const name = document.getElementById('habit-name-input').value.trim();
  if (!name) { showToast('Enter habit name'); return; }
  if (state.habits.find(h => h.name.toLowerCase() === name.toLowerCase())) { showToast('Habit already exists'); return; }
  state.habits.push({ id: uid(), name, created: today() });
  save('habits');
  closeModal('modal-add-habit');
  renderHabits();
  renderDashboard();
  showToast(`"${name}" added`);
}

// ══════════════════════════════════════
// CALENDAR
// ══════════════════════════════════════

/** Shift calendar by n months */
function calShift(n) {
  calMonth += n;
  if (calMonth > 11) { calMonth = 0;  calYear++; }
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  renderCalendar();
}

function renderCalendar() {
  const todayStr = today();

  // Title
  document.getElementById('cal-title').textContent =
    new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Build lookup maps for this month for speed
  const workoutDates  = new Set(state.workouts.map(w => w.date));
  const relapseDates  = new Set((state.nofap?.relapses ?? []));
  const reminderDates = new Set(state.reminders.map(r => r.date));
  // habitDates: any day where at least one habit is logged
  const habitDates = new Set();
  Object.values(state.habitLogs).forEach(log => {
    Object.keys(log).filter(d => log[d]).forEach(d => habitDates.add(d));
  });

  // Grid
  const firstDow = new Date(calYear, calMonth, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const grid = document.getElementById('cal-grid');
  grid.innerHTML = '';

  // Empty leading cells
  for (let i = 0; i < firstDow; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-cell empty';
    grid.appendChild(empty);
  }

  // Day cells
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday = dateStr === todayStr;

    const hasWorkout  = workoutDates.has(dateStr);
    const hasHabit    = habitDates.has(dateStr);
    const hasReminder = reminderDates.has(dateStr);
    const hasRelapse  = relapseDates.has(dateStr);
    const hasData     = hasWorkout || hasHabit || hasReminder || hasRelapse;

    const cell = document.createElement('div');
    cell.className = `cal-cell ${isToday ? 'is-today' : ''} ${hasData ? 'has-data' : ''}`;

    // Dots
    const dots = [
      hasWorkout  ? `<span class="cal-dot dot-workout"></span>`  : '',
      hasHabit    ? `<span class="cal-dot dot-habit"></span>`    : '',
      hasReminder ? `<span class="cal-dot dot-reminder"></span>` : '',
      hasRelapse  ? `<span class="cal-dot dot-relapse"></span>`  : '',
    ].join('');

    cell.innerHTML = `
      <span class="cal-num">${d}</span>
      <div class="cal-dots">${dots}</div>`;

    cell.addEventListener('click', () => openCalDayModal(dateStr));
    grid.appendChild(cell);
  }
}

/** Show day detail modal */
function openCalDayModal(dateStr) {
  document.getElementById('cal-day-title').textContent = formatDate(dateStr);

  const workout   = state.workouts.find(w => w.date === dateStr);
  const reminders = state.reminders.filter(r => r.date === dateStr);
  const isRelapse = (state.nofap?.relapses ?? []).includes(dateStr);

  // Habits completed on this day
  const completedHabits = state.habits.filter(h => state.habitLogs[h.id]?.[dateStr]);

  let html = '';

  // Workout section
  html += `<div class="cal-section">
    <div class="cal-section-title">🏋️ Workout</div>`;
  if (workout) {
    const exList = workout.exercises.map(e => `${e.name} (${e.sets.length} sets)`).join(', ');
    html += `<div class="cal-section-item"><strong>${workout.name}</strong><br><span style="font-size:12px;color:var(--text-3)">${exList}</span></div>`;
  } else {
    html += `<div class="cal-section-none">No workout</div>`;
  }
  html += `</div>`;

  // Habits section
  html += `<div class="cal-section">
    <div class="cal-section-title">◎ Habits (${completedHabits.length}/${state.habits.length})</div>`;
  if (completedHabits.length) {
    html += completedHabits.map(h => `<div class="cal-section-item">✓ ${h.name}</div>`).join('');
  } else {
    html += `<div class="cal-section-none">None completed</div>`;
  }
  html += `</div>`;

  // Reminders section
  html += `<div class="cal-section">
    <div class="cal-section-title">⏰ Reminders</div>`;
  if (reminders.length) {
    html += reminders.map(r => `<div class="cal-section-item">${r.done ? '✓ ' : ''}${r.title}${r.note ? ` — <span style="color:var(--text-3)">${r.note}</span>` : ''}</div>`).join('');
  } else {
    html += `<div class="cal-section-none">None</div>`;
  }
  html += `</div>`;

  // NoFap section
  if (state.nofap) {
    html += `<div class="cal-section">
      <div class="cal-section-title">💪 NoFap</div>
      <div class="cal-section-item">${isRelapse ? '⚠️ Relapse logged' : '✓ Clean day'}</div>
    </div>`;
  }

  document.getElementById('cal-day-body').innerHTML = html;
  openModal('modal-cal-day');
}

// ══════════════════════════════════════
// REMINDERS
// ══════════════════════════════════════

function setReminderFilter(filter) {
  reminderFilter = filter;
  document.querySelectorAll('#reminder-tabs .tab').forEach(t => {
    t.classList.toggle('active', t.dataset.filter === filter);
  });
  renderReminders();
}

function renderReminders() {
  const todayStr  = today();
  const container = document.getElementById('reminders-list');
  container.innerHTML = '';

  // Filter reminders
  let filtered = state.reminders.slice();
  if (reminderFilter === 'today') {
    filtered = filtered.filter(r => r.date === todayStr);
  } else if (reminderFilter === 'upcoming') {
    filtered = filtered.filter(r => r.date > todayStr && !r.done);
  } else if (reminderFilter === 'done') {
    filtered = filtered.filter(r => r.done);
  }
  // 'all' → no filter

  // Sort by date
  filtered.sort((a, b) => a.date.localeCompare(b.date));

  if (!filtered.length) {
    const labels = { today:'today', upcoming:'upcoming', done:'completed', all:'' };
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>No ${labels[reminderFilter]} reminders</p></div>`;
    return;
  }

  filtered.forEach(r => {
    const el = document.createElement('div');
    el.className = `reminder-item ${r.done ? 'done' : ''}`;
    const isPast = r.date < todayStr && !r.done;
    el.innerHTML = `
      <div class="reminder-check" onclick="toggleReminder('${r.id}')">✓</div>
      <div class="reminder-body">
        <div class="reminder-title">${r.title}</div>
        <div class="reminder-meta">
          ${isPast ? `<span style="color:var(--red)">Overdue · </span>` : ''}${formatRelDate(r.date)}
          ${r.note ? ` · ${r.note}` : ''}
        </div>
      </div>
      <div class="reminder-actions">
        <button class="btn btn-ghost btn-sm btn-icon" style="font-size:14px" onclick="openEditReminderModal('${r.id}')">✎</button>
        <button class="btn btn-ghost btn-sm btn-icon" style="font-size:14px;color:var(--red)" onclick="deleteReminder('${r.id}')">✕</button>
      </div>`;
    container.appendChild(el);
  });
}

function openAddReminderModal() {
  document.getElementById('reminder-modal-title').textContent = 'New Reminder';
  document.getElementById('reminder-edit-id').value           = '';
  document.getElementById('reminder-title-input').value       = '';
  document.getElementById('reminder-date-input').value        = today();
  document.getElementById('reminder-note-input').value        = '';
  openModal('modal-reminder');
}

function openEditReminderModal(id) {
  const r = state.reminders.find(r => r.id === id);
  if (!r) return;
  document.getElementById('reminder-modal-title').textContent = 'Edit Reminder';
  document.getElementById('reminder-edit-id').value           = id;
  document.getElementById('reminder-title-input').value       = r.title;
  document.getElementById('reminder-date-input').value        = r.date;
  document.getElementById('reminder-note-input').value        = r.note || '';
  openModal('modal-reminder');
}

function saveReminder() {
  const title = document.getElementById('reminder-title-input').value.trim();
  const date  = document.getElementById('reminder-date-input').value;
  const note  = document.getElementById('reminder-note-input').value.trim();
  if (!title) { showToast('Enter a title'); return; }
  if (!date)  { showToast('Pick a date'); return; }

  const editId = document.getElementById('reminder-edit-id').value;
  if (editId) {
    // Edit existing
    const r = state.reminders.find(r => r.id === editId);
    if (r) { r.title = title; r.date = date; r.note = note; }
    showToast('Reminder updated');
  } else {
    // Add new
    state.reminders.push({ id: uid(), title, date, note, done: false });
    showToast('Reminder added');
  }
  save('reminders');
  closeModal('modal-reminder');
  renderReminders();
  renderDashboard();
}

function toggleReminder(id) {
  const r = state.reminders.find(r => r.id === id);
  if (!r) return;
  r.done = !r.done;
  save('reminders');
  renderReminders();
  renderDashboard();
  showToast(r.done ? '✓ Done!' : 'Marked incomplete');
}

function deleteReminder(id) {
  state.reminders = state.reminders.filter(r => r.id !== id);
  save('reminders');
  renderReminders();
  renderDashboard();
  showToast('Reminder deleted');
}

// ══════════════════════════════════════
// NOFAP
// ══════════════════════════════════════

/** Days since startDate (counting today) */
function nofapCurrentStreak() {
  if (!state.nofap?.startDate) return 0;
  const [sy,sm,sd] = state.nofap.startDate.split('-').map(Number);
  const [ty,tm,td] = today().split('-').map(Number);
  const diff = Math.floor((new Date(ty,tm-1,td) - new Date(sy,sm-1,sd)) / 86400000);
  return Math.max(0, diff + 1); // inclusive
}

function renderNoFap() {
  const container = document.getElementById('nofap-content');
  container.innerHTML = '';

  if (!state.nofap) {
    container.innerHTML = `
      <div style="text-align:center;padding:48px 20px">
        <div style="font-size:52px;margin-bottom:16px">💪</div>
        <div style="font-size:18px;font-weight:700;margin-bottom:8px">Start Your Journey</div>
        <div style="font-size:14px;color:var(--text-2);margin-bottom:28px;line-height:1.6">Track your NoFap streak.<br>Every day counts.</div>
        <button class="btn btn-primary" onclick="startNoFap()" style="padding:14px 32px;font-size:16px">Begin Today</button>
      </div>`;
    return;
  }

  const streak  = nofapCurrentStreak();
  const longest = state.nofap.longestStreak ?? 0;
  const relapses = (state.nofap.relapses ?? []).slice().reverse();

  // Ring fill: goal 90 days
  const pct = Math.min((streak / 90) * 100, 100).toFixed(1);

  container.innerHTML = `
    <div class="nofap-hero">
      <div class="nofap-ring" style="--ring-pct:${pct}%">
        <div class="nofap-ring-inner">
          <div class="nofap-days">${streak}</div>
          <div class="nofap-unit">days clean</div>
        </div>
      </div>
      <div style="font-size:13px;color:var(--text-2)">Goal: 90 days · ${pct}% complete</div>
    </div>

    <div class="nofap-stat-row">
      <div class="nofap-stat">
        <div class="nofap-stat-val">${streak}</div>
        <div class="nofap-stat-lbl">Current</div>
      </div>
      <div class="nofap-stat">
        <div class="nofap-stat-val">${longest}</div>
        <div class="nofap-stat-lbl">Longest</div>
      </div>
      <div class="nofap-stat">
        <div class="nofap-stat-val">${relapses.length}</div>
        <div class="nofap-stat-lbl">Relapses</div>
      </div>
    </div>

    <div style="padding:0 16px;margin-bottom:16px">
      <div style="font-size:12px;color:var(--text-2);margin-bottom:6px">Started: ${formatDate(state.nofap.startDate)}</div>
      <button class="btn btn-danger btn-full" onclick="openModal('modal-nofap-reset')">Log Relapse</button>
    </div>

    ${relapses.length ? `
      <p class="section-label">Relapse History</p>
      ${relapses.map(d => `
        <div class="relapse-item">
          <span class="relapse-date">${formatDate(d)}</span>
          <span class="relapse-label">Relapse</span>
        </div>`).join('')}` : ''}`;
}

function startNoFap() {
  state.nofap = { startDate: today(), longestStreak: 1, relapses: [] };
  save('nofap');
  renderNoFap();
  renderDashboard();
  showToast('Streak started! You got this 💪');
}

function confirmRelapse() {
  if (!state.nofap) return;

  const streak = nofapCurrentStreak();
  // Update longest if needed
  if (streak > (state.nofap.longestStreak ?? 0)) {
    state.nofap.longestStreak = streak;
  }
  // Log relapse date and reset start to tomorrow... actually reset to today+1 means starting fresh from today
  state.nofap.relapses.push(today());
  state.nofap.startDate = today(); // restart from today

  save('nofap');
  closeModal('modal-nofap-reset');
  renderNoFap();
  renderDashboard();
  renderCalendar();
  showToast('Logged. Reset. Get back up.');
}

// ══════════════════════════════════════
// HISTORY
// ══════════════════════════════════════

function renderHistory() {
  const container = document.getElementById('history-list');
  container.innerHTML = '';

  if (!state.workouts.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>Complete your first workout to see history</p></div>`;
    return;
  }

  state.workouts.forEach(w => {
    const el = document.createElement('div');
    el.className = 'history-item';
    const exSummary = w.exercises.map(e => {
      const done = e.sets.filter(s => s.done).length;
      return `${e.name} (${done}/${e.sets.length} sets)`;
    }).join(' · ');
    const duration = w.endTime ? Math.round((w.endTime - w.startTime) / 60000) : null;
    el.innerHTML = `
      <div class="history-date">${formatRelDate(w.date)}</div>
      <div class="history-name">${w.name}${duration ? ` <span style="font-weight:400;color:var(--text-2);font-size:13px">· ${duration}min</span>` : ''}</div>
      <div class="history-exercises">${exSummary || 'No exercises logged'}</div>`;
    container.appendChild(el);
  });
}

// ══════════════════════════════════════
// MODALS (shared)
// ══════════════════════════════════════

function openModal(id) {
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ══════════════════════════════════════
// INIT
// ══════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  load();

  // Navigation buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });

  // Close modals when tapping the overlay background
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  // Enter key shortcuts in modals
  document.getElementById('new-workout-name').addEventListener('keydown',     e => { if (e.key==='Enter') createWorkout(); });
  document.getElementById('habit-name-input').addEventListener('keydown',     e => { if (e.key==='Enter') addHabit(); });
  document.getElementById('reminder-title-input').addEventListener('keydown', e => { if (e.key==='Enter') saveReminder(); });

  // Render starting page
  navigate('dashboard');

  // Register service worker for offline support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  }
});
