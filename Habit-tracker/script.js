const STORE_KEY = 'daily_rituals_v2';
const today = () => new Date().toISOString().slice(0, 10);

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { habits: [] }; }
  catch { return { habits: [] }; }
}
function saveState(s) { localStorage.setItem(STORE_KEY, JSON.stringify(s)); }

let state = loadState();

/* ── Date chip ── */
const dateChip = document.getElementById('date-chip');
const now = new Date();
dateChip.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/* ── Streak calc ── */
function calcStreak(habit) {
  if (!habit.completedDates || !habit.completedDates.length) return 0;
  const set = new Set(habit.completedDates);
  let streak = 0;
  const d = new Date();
  // if not done today, start from yesterday
  if (!set.has(today())) d.setDate(d.getDate() - 1);
  while (true) {
    const key = d.toISOString().slice(0, 10);
    if (!set.has(key)) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function totalDone(habit) {
  return (habit.completedDates || []).length;
}

function isDoneToday(habit) {
  return (habit.completedDates || []).includes(today());
}

/* ── Render ── */
function render() {
  const container = document.getElementById('habits-container');
  const sectionHead = document.getElementById('section-head');
  const habits = state.habits;

  // Stats
  const doneCount = habits.filter(isDoneToday).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, calcStreak(h)), 0);
  document.getElementById('stat-total').textContent = habits.length;
  document.getElementById('stat-done').textContent = `${doneCount}/${habits.length}`;
  document.getElementById('stat-streak').textContent = `${bestStreak}d`;

  sectionHead.style.display = habits.length ? 'flex' : 'none';

  if (!habits.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📓</span>
        <h3>Your journal is empty</h3>
        <p>Add your first habit above and start building your streak.</p>
      </div>`;
    return;
  }

  // Sort: undone first, then done
  const sorted = [...habits].sort((a, b) => {
    const ad = isDoneToday(a) ? 1 : 0, bd = isDoneToday(b) ? 1 : 0;
    return ad - bd;
  });

  container.innerHTML = sorted.map(h => {
    const done = isDoneToday(h);
    const streak = calcStreak(h);
    const total = totalDone(h);
    const hot = streak >= 3;
    const checked = done ? 'checked' : '';
    const doneClass = done ? 'done' : '';
    const streakClass = streak > 0 ? (hot ? 'streak hot' : 'streak active') : 'streak';

    // Ring: 7-day progress
    const last7 = Array.from({length:7}, (_,i) => {
      const d = new Date(); d.setDate(d.getDate() - i);
      return d.toISOString().slice(0, 10);
    });
    const last7done = last7.filter(d => (h.completedDates || []).includes(d)).length;
    const r = 19, circ = 2 * Math.PI * r;
    const pct = last7done / 7;
    const offset = circ * (1 - pct);

    return `
      <div class="habit-card ${doneClass}" data-id="${h.id}">
        <label class="check-wrap">
          <input type="checkbox" ${checked} onchange="toggleDone('${h.id}')" aria-label="Mark ${h.name} complete" />
          <div class="check-visual">
            <svg class="checkmark" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="2,7 5.5,11 12,3"/>
            </svg>
          </div>
        </label>
        <div class="habit-body">
          <div class="habit-name">${escHtml(h.name)}</div>
          <div class="habit-meta">
            <span class="${streakClass}">
              ${streak > 0 ? (hot ? '<span class="flame">🔥</span>' : '<span style="font-size:0.85rem">✦</span>') : ''}
              <span class="streak-num">${streak}</span>
              <span>day${streak !== 1 ? 's' : ''}</span>
            </span>
            <span class="done-count">${total} total</span>
          </div>
        </div>
        <div class="progress-ring-wrap" title="${last7done}/7 days this week">
          <svg width="44" height="44" viewBox="0 0 44 44">
            <circle class="ring-bg" cx="22" cy="22" r="${r}" />
            <circle class="ring-fg" cx="22" cy="22" r="${r}"
              stroke-dasharray="${circ.toFixed(2)}"
              stroke-dashoffset="${offset.toFixed(2)}"
              stroke="${done ? '#5A9B70' : '#C0562A'}" />
          </svg>
          <span class="ring-label">${last7done}/7</span>
        </div>
        <button class="del-btn" onclick="deleteHabit('${h.id}')" aria-label="Delete habit: ${h.name}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>`;
  }).join('');
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function toggleDone(id) {
  const t = today();
  state.habits = state.habits.map(h => {
    if (h.id !== id) return h;
    const dates = h.completedDates || [];
    const already = dates.includes(t);
    return { ...h, completedDates: already ? dates.filter(d => d !== t) : [...dates, t] };
  });
  saveState(state);
  render();
}

function deleteHabit(id) {
  if (!confirm('Remove this habit and all its history?')) return;
  state.habits = state.habits.filter(h => h.id !== id);
  saveState(state);
  render();
}

function addHabit(name) {
  const trimmed = name.trim();
  if (!trimmed) return;
  state.habits.unshift({ id: `h_${Date.now()}`, name: trimmed, completedDates: [] });
  saveState(state);
  render();
}

document.getElementById('add-btn').addEventListener('click', () => {
  const inp = document.getElementById('habit-input');
  addHabit(inp.value);
  inp.value = '';
  inp.focus();
});
document.getElementById('habit-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('add-btn').click();
});

render();
