// profile.js
if (!Auth.isLoggedIn()) window.location.href = '/login.html';

(async () => {
  try {
    const [user, watchlist] = await Promise.all([
      apiFetch('/profile'),
      apiFetch('/watchlist')
    ]);

    const stats = {
      total: watchlist.length,
      watching: watchlist.filter(w => w.status === 'watching').length,
      completed: watchlist.filter(w => w.status === 'completed').length,
    };

    document.getElementById('profileContent').innerHTML = `
      <div class="profile-header">
        <div class="profile-avatar-big">${user.username[0].toUpperCase()}</div>
        <div class="profile-info">
          <h2>${user.username}</h2>
          <p>${user.email}</p>
          <p style="margin-top:4px">Member since ${new Date(user.created_at).toLocaleDateString('en-US', {year:'numeric',month:'long'})}</p>
        </div>
        <div class="profile-stats">
          <div class="pstat"><div class="pstat-val">${stats.total}</div><div class="pstat-label">In List</div></div>
          <div class="pstat"><div class="pstat-val">${stats.watching}</div><div class="pstat-label">Watching</div></div>
          <div class="pstat"><div class="pstat-val">${stats.completed}</div><div class="pstat-label">Completed</div></div>
        </div>
      </div>

      <h3 class="section-title" style="font-size:1.4rem;margin-bottom:16px"><span class="dot"></span>Recent Watchlist</h3>
      ${buildWLTable(watchlist.slice(0, 10))}

      <div style="margin-top:16px">
        <a href="/watchlist.html" class="btn btn-ghost">View Full Watchlist →</a>
      </div>
    `;
  } catch (err) {
    document.getElementById('profileContent').innerHTML =
      `<div class="empty-state"><h3>Failed to load profile</h3><p>${err.message}</p></div>`;
  }
})();

function buildWLTable(list) {
  if (!list.length) return `<div class="empty-state"><h3>Nothing in your list yet</h3><p><a href="/search.html" style="color:var(--accent-cyan)">Browse anime</a> to get started.</p></div>`;
  return `<table class="wl-table">
    <thead><tr>
      <th></th><th>Title</th><th>Type</th><th>Progress</th><th>Status</th><th>Score</th>
    </tr></thead>
    <tbody>
      ${list.map(w => `
        <tr>
          <td><img class="wl-thumb" src="${w.cover_image||''}" alt="${w.title}" onerror="imgFallback(this)"></td>
          <td><div class="wl-title" onclick="goToAnime(${w.anime_id})">${w.title}</div></td>
          <td>${w.type||'TV'}</td>
          <td>${w.progress||0}/${w.episodes||'?'}</td>
          <td><span class="tag">${w.status.replace(/_/g,' ')}</span></td>
          <td>${w.score ? `★ ${w.score}` : '—'}</td>
        </tr>`).join('')}
    </tbody>
  </table>`;
}
