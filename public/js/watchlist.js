// watchlist.js
if (!Auth.isLoggedIn()) window.location.href = '/login.html';

let allWL = [];

(async () => {
  try {
    allWL = await apiFetch('/watchlist');
    filterWL('all', document.querySelector('.wl-tab'));
  } catch (err) {
    document.getElementById('wlContent').innerHTML =
      `<div class="empty-state"><h3>Failed to load watchlist</h3><p>${err.message}</p></div>`;
  }
})();

function filterWL(status, btn) {
  document.querySelectorAll('.wl-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  const filtered = status === 'all' ? allWL : allWL.filter(w => w.status === status);
  const el = document.getElementById('wlContent');

  if (!filtered.length) {
    el.innerHTML = `<div class="empty-state"><h3>Nothing here yet</h3>
      <p><a href="/search.html" style="color:var(--accent-cyan)">Browse anime</a> to add some.</p></div>`;
    return;
  }

  el.innerHTML = `
    <table class="wl-table">
      <thead><tr>
        <th></th><th>Title</th><th>Type</th><th>Progress</th>
        <th>Status</th><th>Score</th><th></th>
      </tr></thead>
      <tbody>
        ${filtered.map(w => `
          <tr id="wlrow-${w.anime_id}">
            <td><img class="wl-thumb" src="${w.cover_image||''}" alt="${w.title}" onerror="imgFallback(this)"></td>
            <td><div class="wl-title" onclick="goToAnime(${w.anime_id})">${w.title}</div></td>
            <td>${w.type||'TV'}</td>
            <td>${w.progress||0}/${w.episodes||'?'}</td>
            <td>
              <select onchange="updateStatus(${w.anime_id}, this.value)"
                style="padding:4px 8px;font-size:12px;border-radius:4px">
                ${['watching','completed','plan_to_watch','on_hold','dropped'].map(s =>
                  `<option value="${s}" ${w.status===s?'selected':''}>${s.replace(/_/g,' ')}</option>`
                ).join('')}
              </select>
            </td>
            <td>${w.score ? `★ ${w.score}` : '—'}</td>
            <td>
              <button onclick="removeWL(${w.anime_id})"
                style="color:var(--accent-red);background:none;font-size:16px;padding:4px" title="Remove">✕</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

async function updateStatus(animeId, status) {
  try {
    await apiFetch(`/watchlist/${animeId}`, { method: 'PUT', body: JSON.stringify({ status, progress: 0 }) });
    const item = allWL.find(w => w.anime_id === animeId);
    if (item) item.status = status;
    showToast('Status updated', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

async function removeWL(animeId) {
  try {
    await apiFetch(`/watchlist/${animeId}`, { method: 'DELETE' });
    allWL = allWL.filter(w => w.anime_id !== animeId);
    document.getElementById(`wlrow-${animeId}`)?.remove();
    showToast('Removed from watchlist', 'info');
  } catch (err) { showToast(err.message, 'error'); }
}
