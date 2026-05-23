// ── AniStream Main JS ──────────────────────────────────────────────────────

const API = '/api';

// ─── Auth State ────────────────────────────────────────────────────────────

const Auth = {
  getToken:   () => localStorage.getItem('token'),
  getUser:    () => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } },
  isAdmin:    () => Auth.getUser()?.role === 'admin',
  isLoggedIn: () => !!Auth.getToken(),
  login(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
  }
};

// ─── Auth Gate — redirect to login if not signed in ───────────────────────
// Pages that are PUBLIC (no login required):
const PUBLIC_PAGES = ['/login.html', '/index.html', '/', '/search.html', '/anime-detail.html'];
const isPublicPage = PUBLIC_PAGES.some(p =>
  window.location.pathname === p ||
  window.location.pathname.endsWith(p)
);

if (!isPublicPage && !Auth.isLoggedIn()) {
  // Save where they were trying to go, redirect to login
  sessionStorage.setItem('redirect_after_login', window.location.href);
  window.location.replace('/login.html');
}

// ─── API Fetch Wrapper ─────────────────────────────────────────────────────

async function apiFetch(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...opts.headers };
  const token = Auth.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API + path, { ...opts, headers });

  // Token expired / invalid → kick to login
  if (res.status === 401) {
    Auth.logout();
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ─── Toast ─────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info') {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.borderLeftColor = type === 'error'   ? 'var(--accent-red)'
                           : type === 'success' ? '#16a34a'
                           : 'var(--accent-cyan)';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3200);
}

// ─── Image fallback ────────────────────────────────────────────────────────

function imgFallback(img) {
  img.onerror = null;
  img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='220' viewBox='0 0 160 220'%3E%3Crect width='160' height='220' fill='%23111827'/%3E%3Ctext x='80' y='115' text-anchor='middle' fill='%234a5568' font-size='32'%3E?%3C/text%3E%3C/svg%3E";
}

// ─── Build anime card HTML ─────────────────────────────────────────────────

function buildCard(anime) {
  const statusMap   = { Airing: 'airing', Upcoming: 'upcoming', Finished: '' };
  const badgeLabel  = anime.status;
  return `
    <div class="anime-card" onclick="goToAnime(${anime.id})">
      <div class="card-poster">
        <img src="${anime.cover_image || ''}" alt="${anime.title}"
             loading="lazy" onerror="imgFallback(this)">
        <span class="card-badge ${statusMap[anime.status] || ''}">${badgeLabel}</span>
        ${anime.score ? `<span class="card-score">★ ${anime.score}</span>` : ''}
        <div class="card-overlay">
          <div class="overlay-title">${anime.title}</div>
          <div class="overlay-btns">
            <button class="btn btn-primary"
              onclick="event.stopPropagation(); goToAnime(${anime.id})">Details</button>
            <button class="btn btn-ghost"
              onclick="event.stopPropagation(); quickAdd(${anime.id})">+ List</button>
          </div>
        </div>
      </div>
      <div class="card-info">
        <div class="card-title">${anime.title}</div>
        <div class="card-meta">${anime.type || 'TV'} · ${anime.year || '—'}</div>
      </div>
    </div>`;
}

// ─── Navigation ────────────────────────────────────────────────────────────

function goToAnime(id) { window.location.href = `/anime-detail.html?id=${id}`; }

async function quickAdd(animeId) {
  try {
    await apiFetch('/watchlist', {
      method: 'POST',
      body: JSON.stringify({ anime_id: animeId, status: 'plan_to_watch' })
    });
    showToast('Added to watchlist!', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

// ─── Render grid ──────────────────────────────────────────────────────────

function renderGrid(containerId, animeList) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!animeList.length) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <h3>No anime found</h3><p>Try syncing from the admin panel.</p>
    </div>`;
    return;
  }
  el.innerHTML = animeList.map(buildCard).join('');
}

// ─── Pagination ────────────────────────────────────────────────────────────

function renderPagination(containerId, total, page, limit, onPageChange) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) { el.innerHTML = ''; return; }

  let html = '';
  const start = Math.max(1, page - 2);
  const end   = Math.min(totalPages, page + 2);

  if (start > 1) html += `<button class="page-btn" onclick="(${onPageChange.toString()})(1)">1</button>`;
  if (start > 2) html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
  for (let i = start; i <= end; i++) {
    html += `<button class="page-btn ${i===page?'active':''}"
      onclick="(${onPageChange.toString()})(${i})">${i}</button>`;
  }
  if (end < totalPages - 1) html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
  if (end < totalPages)     html += `<button class="page-btn" onclick="(${onPageChange.toString()})(${totalPages})">${totalPages}</button>`;
  el.innerHTML = html;
}

// ─── Navbar search suggestions ────────────────────────────────────────────

function initSearchSuggest() {
  const input = document.getElementById('navSearch');
  const box   = document.getElementById('suggestBox');
  if (!input || !box) return;

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { box.classList.remove('open'); return; }
    timer = setTimeout(async () => {
      try {
        const results = await apiFetch(`/search/suggest?q=${encodeURIComponent(q)}`);
        if (!results?.length) { box.classList.remove('open'); return; }
        box.innerHTML = results.map(a => `
          <div class="suggest-item" onclick="goToAnime(${a.id})">
            <img src="${a.cover_image || ''}" onerror="imgFallback(this)">
            <div>
              <div class="sug-title">${a.title}</div>
              <div class="sug-type">${a.type}</div>
            </div>
          </div>`).join('');
        box.classList.add('open');
      } catch {}
    }, 350);
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter')
      window.location.href = `/search.html?q=${encodeURIComponent(input.value.trim())}`;
  });

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !box.contains(e.target)) box.classList.remove('open');
  });
}

// ─── Notification Bell ────────────────────────────────────────────────────

let notifPollTimer = null;

async function initNotifications() {
  const bell = document.getElementById('notifBell');
  const panel = document.getElementById('notifPanel');
  if (!bell || !panel) return;

  await refreshNotifBadge();

  // Poll every 90 seconds for new notifications
  notifPollTimer = setInterval(refreshNotifBadge, 90000);

  bell.addEventListener('click', async (e) => {
    e.stopPropagation();
    const isOpen = panel.classList.contains('open');
    if (isOpen) {
      panel.classList.remove('open');
    } else {
      panel.classList.add('open');
      await loadNotifPanel(panel);
    }
  });

  document.addEventListener('click', (e) => {
    if (!bell.contains(e.target) && !panel.contains(e.target)) {
      panel.classList.remove('open');
    }
  });
}

async function refreshNotifBadge() {
  const badge = document.getElementById('notifBadge');
  if (!badge) return;
  try {
    const data = await apiFetch('/notifications/unread-count');
    if (data?.count > 0) {
      badge.textContent = data.count > 99 ? '99+' : data.count;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  } catch {}
}

async function loadNotifPanel(panel) {
  panel.innerHTML = `
    <div class="notif-header">
      <span>Notifications</span>
      <button onclick="markAllRead()" class="notif-mark-all">Mark all read</button>
    </div>
    <div class="notif-list" id="notifList">
      <div style="text-align:center;padding:24px;color:var(--text-muted)">
        <div class="spinner" style="width:24px;height:24px;margin:0 auto"></div>
      </div>
    </div>`;

  try {
    const notifs = await apiFetch('/notifications');
    const listEl = document.getElementById('notifList');
    if (!notifs?.length) {
      listEl.innerHTML = `<div class="notif-empty">
        <div style="font-size:28px;margin-bottom:8px">🔔</div>
        <p>You're all caught up!</p>
      </div>`;
      return;
    }
    listEl.innerHTML = notifs.map(n => `
      <div class="notif-item ${n.is_read ? '' : 'unread'}" id="notif-${n.id}">
        <img class="notif-thumb" src="${n.cover_image || ''}" onerror="imgFallback(this)">
        <div class="notif-body">
          <p class="notif-msg">${n.message}</p>
          <span class="notif-time">${timeAgo(n.created_at)}</span>
        </div>
        <div class="notif-actions">
          ${!n.is_read ? `<button onclick="markOneRead(${n.id})" title="Mark read">✓</button>` : ''}
          <button onclick="deleteNotif(${n.id})" title="Dismiss">✕</button>
        </div>
      </div>`).join('');
  } catch {
    document.getElementById('notifList').innerHTML =
      `<div class="notif-empty"><p>Could not load notifications.</p></div>`;
  }
}

async function markOneRead(id) {
  try {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    const el = document.getElementById(`notif-${id}`);
    if (el) el.classList.remove('unread');
    refreshNotifBadge();
  } catch {}
}

async function markAllRead() {
  try {
    await apiFetch('/notifications/read-all', { method: 'PATCH' });
    document.querySelectorAll('.notif-item.unread').forEach(el => el.classList.remove('unread'));
    refreshNotifBadge();
  } catch {}
}

async function deleteNotif(id) {
  try {
    await apiFetch(`/notifications/${id}`, { method: 'DELETE' });
    document.getElementById(`notif-${id}`)?.remove();
    refreshNotifBadge();
    // Show empty state if none left
    const list = document.getElementById('notifList');
    if (list && !list.querySelector('.notif-item')) {
      list.innerHTML = `<div class="notif-empty"><div style="font-size:28px;margin-bottom:8px">🔔</div><p>You're all caught up!</p></div>`;
    }
  } catch {}
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// ─── Navbar user state ────────────────────────────────────────────────────

function initNavUser() {
  const loginBtn    = document.getElementById('navLogin');
  const userBtn     = document.getElementById('navUser');
  const userInitial = document.getElementById('navUserInitial');
  const notifWrap   = document.getElementById('notifWrap');
  const dropdown    = document.getElementById('userDropdown');

  if (Auth.isLoggedIn()) {
    const user = Auth.getUser();
    if (loginBtn)    loginBtn.style.display    = 'none';
    if (userBtn)     userBtn.style.display     = 'flex';
    if (notifWrap)   notifWrap.style.display   = 'flex';
    if (userInitial) userInitial.textContent   = (user?.username || 'U')[0].toUpperCase();

    // Click the avatar to open/close dropdown
    if (userBtn && dropdown) {
      userBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('open');
      });
      // Click anywhere else to close
      document.addEventListener('click', () => {
        dropdown.classList.remove('open');
      });
    }
  } else {
    if (loginBtn)  loginBtn.style.display  = 'inline-flex';
    if (userBtn)   userBtn.style.display   = 'none';
    if (notifWrap) notifWrap.style.display = 'none';
  }
}

// ─── Init on load ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initSearchSuggest();
  initNavUser();
  if (Auth.isLoggedIn()) initNotifications();
});

