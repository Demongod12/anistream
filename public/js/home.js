// home.js — loads all homepage sections dynamically from DB-backed API

(async () => {
  await loadHero();
  await loadTrending();
  await loadUpcoming();
  await loadSchedule();
  await loadLatestEpisodes();
})();

// ─── Hero / Featured ────────────────────────────────────────────────────────

async function loadHero() {
  try {
    const featured = await apiFetch('/anime/featured');
    if (!featured.length) return;

    const container = document.getElementById('heroSlider');
    const dotsEl    = document.getElementById('heroDots');
    if (!container) return;

    container.innerHTML = featured.map((a, i) => `
      <div class="hero-slide ${i === 0 ? 'active' : ''}" data-index="${i}">
        <img class="hero-bg" src="${a.cover_image || ''}" alt="${a.title}" onerror="imgFallback(this)">
        <div class="hero-gradient"></div>
        <div class="hero-content container">
          <span class="hero-badge">${a.status}</span>
          <h1 class="hero-title">${a.title}</h1>
          <div class="hero-meta">
            ${a.score ? `<span class="score">★ ${a.score}</span>` : ''}
            <span>${a.type}</span>
            ${a.year ? `<span>${a.year}</span>` : ''}
            ${a.episodes ? `<span>${a.episodes} eps</span>` : ''}
          </div>
          <p class="hero-synopsis">${a.synopsis || ''}</p>
          <div class="hero-btns">
            <a href="/anime-detail.html?id=${a.id}" class="btn btn-primary">▶ Watch Now</a>
            <button class="btn btn-ghost" onclick="quickAdd(${a.id})">+ Add to List</button>
          </div>
        </div>
      </div>`).join('');

    if (dotsEl) {
      dotsEl.innerHTML = featured.map((_, i) =>
        `<div class="hero-dot ${i === 0 ? 'active' : ''}" onclick="goSlide(${i})"></div>`
      ).join('');
    }

    let current = 0;
    window.goSlide = (n) => {
      document.querySelectorAll('.hero-slide').forEach(s => s.classList.remove('active'));
      document.querySelectorAll('.hero-dot').forEach(d => d.classList.remove('active'));
      current = n;
      document.querySelector(`.hero-slide[data-index="${n}"]`)?.classList.add('active');
      document.querySelectorAll('.hero-dot')[n]?.classList.add('active');
    };

    // Auto-rotate every 6s
    setInterval(() => goSlide((current + 1) % featured.length), 6000);

  } catch (err) {
    console.error('Hero load failed:', err);
  }
}

// ─── Trending (ranked list) ─────────────────────────────────────────────────

async function loadTrending() {
  try {
    const list = await apiFetch('/anime/trending');
    const el = document.getElementById('trendingList');
    if (!el) return;

    el.innerHTML = list.map((a, i) => `
      <div class="trending-item" onclick="goToAnime(${a.id})">
        <div class="trending-rank ${i < 3 ? 'top' : ''}">${String(i + 1).padStart(2, '0')}</div>
        <img class="trending-thumb" src="${a.cover_image || ''}" alt="${a.title}" onerror="imgFallback(this)">
        <div class="trending-info">
          <div class="trending-title">${a.title}</div>
          <div class="trending-meta">${a.type} · ${a.year || '—'}</div>
        </div>
        ${a.score ? `<div class="trending-score">★ ${a.score}</div>` : ''}
      </div>`).join('');
  } catch (err) {
    console.error('Trending load failed:', err);
  }
}

// ─── Upcoming ───────────────────────────────────────────────────────────────

async function loadUpcoming() {
  try {
    const list = await apiFetch('/anime/upcoming');
    renderGrid('upcomingGrid', list);
  } catch (err) {
    console.error('Upcoming load failed:', err);
  }
}

// ─── Latest Episodes (airing, sorted by score) ─────────────────────────────

async function loadLatestEpisodes() {
  try {
    const data = await apiFetch('/anime?status=Airing&limit=6');
    renderGrid('latestGrid', data.data || []);
  } catch (err) {
    console.error('Latest load failed:', err);
  }
}

// ─── Schedule ───────────────────────────────────────────────────────────────

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

async function loadSchedule() {
  try {
    const all = await apiFetch('/anime/schedule');
    const today = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

    const tabsEl = document.getElementById('scheduleTabs');
    const listEl = document.getElementById('scheduleList');
    if (!tabsEl || !listEl) return;

    tabsEl.innerHTML = DAYS.map(d => `
      <button class="day-tab ${d === today ? 'active' : ''}"
        onclick="filterSchedule('${d}', this)">${d.slice(0,3)}</button>`
    ).join('');

    window.filterSchedule = (day, btn) => {
      document.querySelectorAll('.day-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const items = all.filter(s => s.day_of_week === day);
      renderScheduleList(listEl, items);
    };

    renderScheduleList(listEl, all.filter(s => s.day_of_week === today));

  } catch (err) {
    console.error('Schedule load failed:', err);
  }
}

function renderScheduleList(el, items) {
  if (!items.length) {
    el.innerHTML = '<div class="empty-state"><h3>No schedule for this day</h3></div>';
    return;
  }
  el.innerHTML = items.map(s => `
    <div class="schedule-item" onclick="goToAnime(${s.anime_id})">
      <span class="schedule-time">${s.air_time ? s.air_time.slice(0,5) : '??:??'}</span>
      <span class="schedule-title">${s.title}</span>
      <span class="schedule-ep">${s.episode_number ? `Ep ${s.episode_number}` : ''}</span>
    </div>`).join('');
}
