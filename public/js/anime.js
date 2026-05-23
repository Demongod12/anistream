// anime.js — builds the full detail page dynamically from API

const animeId = new URLSearchParams(window.location.search).get('id');
if (!animeId) window.location.href = '/';

let animeData = null;
let selectedRating = 0;

(async () => {
  try {
    animeData = await apiFetch(`/anime/${animeId}`);
    buildPage(animeData);
  } catch (err) {
    document.getElementById('detailPage').innerHTML =
      `<div class="empty-state" style="padding-top:120px">
        <h3>Anime not found</h3>
        <p>${err.message}</p>
        <a href="/" class="btn btn-primary" style="margin-top:20px">Go Home</a>
      </div>`;
  }
})();

// ─── Build full page ────────────────────────────────────────────────────────

function buildPage(a) {
  document.title = `${a.title} — AniStream`;

  const genres = safeJSON(a.genres, []);
  const studios = safeJSON(a.studios, []);

  document.getElementById('detailPage').innerHTML = `
    <!-- Banner -->
    <div class="detail-banner">
      <img src="${a.cover_image || ''}" alt="${a.title}" onerror="imgFallback(this)">
      <div class="detail-banner-gradient"></div>
    </div>

    <div class="container detail-info-wrap">
      <div class="detail-info">

        <!-- Poster + watchlist -->
        <div class="detail-poster">
          <img src="${a.cover_image || ''}" alt="${a.title}" onerror="imgFallback(this)">
          ${Auth.isLoggedIn() ? `
            <button class="detail-watchlist-btn" id="wlBtn" onclick="toggleWatchlist()">+ Add to Watchlist</button>
            <select id="wlStatus" style="margin-top:8px;display:none" onchange="updateWLStatus()">
              <option value="watching">Watching</option>
              <option value="completed">Completed</option>
              <option value="plan_to_watch">Plan to Watch</option>
              <option value="on_hold">On Hold</option>
              <option value="dropped">Dropped</option>
            </select>
          ` : `<a href="/login.html" class="detail-watchlist-btn" style="display:block;text-align:center">Sign in to Add</a>`}
        </div>

        <!-- Meta -->
        <div class="detail-meta">
          <h1>${a.title}</h1>
          ${a.title_japanese ? `<div class="jp-title">${a.title_japanese}</div>` : ''}

          <div class="detail-stats">
            ${a.score ? `<div class="stat-item"><span class="stat-value">${a.score}</span><span class="stat-label">Score</span></div>` : ''}
            ${a.rank ? `<div class="stat-item"><span class="stat-value">#${a.rank}</span><span class="stat-label">Rank</span></div>` : ''}
            ${a.popularity ? `<div class="stat-item"><span class="stat-value">#${a.popularity}</span><span class="stat-label">Popularity</span></div>` : ''}
            ${a.episodes ? `<div class="stat-item"><span class="stat-value">${a.episodes}</span><span class="stat-label">Episodes</span></div>` : ''}
          </div>

          <div class="detail-tags">
            <span class="tag">${a.type || 'TV'}</span>
            <span class="tag" style="color:${a.status==='Airing'?'#16a34a':a.status==='Upcoming'?'var(--accent-gold)':'var(--text-muted)'}">${a.status}</span>
            ${a.year ? `<span class="tag">${a.season ? a.season.charAt(0).toUpperCase()+a.season.slice(1)+' ' : ''}${a.year}</span>` : ''}
            ${genres.map(g => `<span class="tag">${g}</span>`).join('')}
          </div>

          <p class="detail-synopsis collapsed" id="synopsis">${a.synopsis || 'No synopsis available.'}</p>
          ${(a.synopsis||'').length > 280 ? `<button class="synopsis-toggle" onclick="toggleSynopsis()">Read more</button>` : ''}

          <div style="color:var(--text-muted);font-size:13px;margin-top:8px">
            ${studios.length ? `<span><strong style="color:var(--text-secondary)">Studio:</strong> ${studios.join(', ')}</span>` : ''}
            ${a.source ? `<span style="margin-left:16px"><strong style="color:var(--text-secondary)">Source:</strong> ${a.source}</span>` : ''}
            ${a.duration ? `<span style="margin-left:16px"><strong style="color:var(--text-secondary)">Duration:</strong> ${a.duration}</span>` : ''}
          </div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="detail-tabs" style="margin-top:32px">
        <button class="detail-tab active" onclick="switchTab('episodes', this)">Episodes</button>
        <button class="detail-tab" onclick="switchTab('reviews', this)">Reviews</button>
        <button class="detail-tab" onclick="switchTab('info', this)">Info</button>
      </div>

      <!-- Tab panels -->
      <div id="tabEpisodes">${buildEpisodesTab(a.episodes || [])}</div>
      <div id="tabReviews" style="display:none">${buildReviewsTab(a.reviews || [])}</div>
      <div id="tabInfo" style="display:none">${buildInfoTab(a)}</div>
    </div>`;

  checkWatchlistStatus();
}

// ─── Tab switching ─────────────────────────────────────────────────────────

function switchTab(name, btn) {
  ['episodes','reviews','info'].forEach(t => {
    document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1)).style.display = t === name ? '' : 'none';
  });
  document.querySelectorAll('.detail-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ─── Episodes tab ──────────────────────────────────────────────────────────

function buildEpisodesTab(episodes) {
  if (!episodes.length) return `<div class="empty-state"><h3>No episode data yet</h3><p>Episodes will appear once synced from the API.</p></div>`;
  return `<div class="episode-grid">
    ${episodes.map(e => `
      <button class="ep-btn ${e.filler ? 'filler' : ''}" title="${e.title || 'Episode ' + e.episode_number}${e.filler?' (Filler)':''}">
        ${e.episode_number}
      </button>`).join('')}
  </div>
  <p style="color:var(--text-muted);font-size:12px">
    <span style="color:var(--accent-gold)">■</span> Filler episodes
  </p>`;
}

// ─── Reviews tab ───────────────────────────────────────────────────────────

function buildReviewsTab(reviews) {
  const form = Auth.isLoggedIn() ? `
    <div class="review-form">
      <h3>Write a Review</h3>
      <div class="rating-stars" id="ratingStars">
        ${[1,2,3,4,5,6,7,8,9,10].map(n =>
          `<button class="star-btn" data-val="${n}" onclick="setRating(${n})">★</button>`
        ).join('')}
      </div>
      <p style="color:var(--text-muted);font-size:12px;margin-bottom:10px" id="ratingLabel">Select a rating (1–10)</p>
      <textarea id="reviewText" rows="4" placeholder="Share your thoughts…" style="margin-bottom:12px"></textarea>
      <button class="btn btn-primary" onclick="submitReview()">Submit Review</button>
    </div>` : `<div class="review-form" style="text-align:center">
      <p style="color:var(--text-muted)">
        <a href="/login.html" style="color:var(--accent-cyan);font-weight:600">Sign in</a> to write a review
      </p>
    </div>`;

  const cards = reviews.length ? reviews.map(r => `
    <div class="review-card">
      <div class="review-header">
        <div class="reviewer-avatar">${r.username[0].toUpperCase()}</div>
        <div>
          <div class="reviewer-name">${r.username}</div>
          <div class="review-date">${new Date(r.created_at).toLocaleDateString()}</div>
        </div>
        <div class="review-rating">★ ${r.rating}/10</div>
      </div>
      ${r.review_text ? `<p class="review-text">${r.review_text}</p>` : ''}
    </div>`).join('') :
    `<div class="empty-state"><h3>No reviews yet</h3><p>Be the first to review this anime!</p></div>`;

  return form + cards;
}

// ─── Info tab ──────────────────────────────────────────────────────────────

function buildInfoTab(a) {
  const rows = [
    ['Type', a.type],
    ['Status', a.status],
    ['Episodes', a.episodes],
    ['Duration', a.duration],
    ['Rating', a.rating],
    ['Season', a.season && a.year ? `${a.season} ${a.year}` : a.year],
    ['Aired', [a.aired_from, a.aired_to].filter(Boolean).join(' → ')],
    ['Source', a.source],
    ['Score', a.score ? `${a.score} (${(a.scored_by||0).toLocaleString()} votes)` : null],
    ['Rank', a.rank ? `#${a.rank}` : null],
    ['Popularity', a.popularity ? `#${a.popularity}` : null],
  ].filter(([,v]) => v);

  return `<table style="width:100%;border-collapse:collapse;font-size:14px">
    ${rows.map(([k,v]) => `
      <tr>
        <td style="padding:10px 16px 10px 0;color:var(--text-muted);font-weight:600;
                   border-bottom:1px solid var(--border);width:160px">${k}</td>
        <td style="padding:10px 0;border-bottom:1px solid var(--border);color:var(--text-secondary)">${v}</td>
      </tr>`).join('')}
  </table>`;
}

// ─── Synopsis toggle ───────────────────────────────────────────────────────

function toggleSynopsis() {
  const el = document.getElementById('synopsis');
  const btn = document.querySelector('.synopsis-toggle');
  el.classList.toggle('collapsed');
  btn.textContent = el.classList.contains('collapsed') ? 'Read more' : 'Read less';
}

// ─── Watchlist ─────────────────────────────────────────────────────────────

async function checkWatchlistStatus() {
  if (!Auth.isLoggedIn()) return;
  try {
    const wl = await apiFetch('/watchlist');
    const entry = wl.find(w => w.anime_id == animeId);
    const btn = document.getElementById('wlBtn');
    const sel = document.getElementById('wlStatus');
    if (entry && btn) {
      btn.textContent = '✓ In Watchlist';
      btn.classList.add('added');
      if (sel) { sel.value = entry.status; sel.style.display = ''; }
    }
  } catch {}
}

async function toggleWatchlist() {
  const btn = document.getElementById('wlBtn');
  const sel = document.getElementById('wlStatus');
  const isAdded = btn.classList.contains('added');

  if (isAdded) {
    try {
      await apiFetch(`/watchlist/${animeId}`, { method: 'DELETE' });
      btn.textContent = '+ Add to Watchlist';
      btn.classList.remove('added');
      if (sel) sel.style.display = 'none';
      showToast('Removed from watchlist', 'info');
    } catch (err) { showToast(err.message, 'error'); }
  } else {
    try {
      await apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ anime_id: animeId }) });
      btn.textContent = '✓ In Watchlist';
      btn.classList.add('added');
      if (sel) sel.style.display = '';
      showToast('Added to watchlist!', 'success');
    } catch (err) { showToast(err.message, 'error'); }
  }
}

async function updateWLStatus() {
  const status = document.getElementById('wlStatus').value;
  try {
    await apiFetch(`/watchlist/${animeId}`, {
      method: 'PUT',
      body: JSON.stringify({ status, progress: 0 })
    });
    showToast('Status updated', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

// ─── Rating & Review ───────────────────────────────────────────────────────

function setRating(n) {
  selectedRating = n;
  document.querySelectorAll('.star-btn').forEach(b => {
    b.classList.toggle('active', parseInt(b.dataset.val) <= n);
  });
  document.getElementById('ratingLabel').textContent = `Rating: ${n}/10`;
}

async function submitReview() {
  if (!selectedRating) return showToast('Please select a rating', 'error');
  const text = document.getElementById('reviewText').value.trim();

  // ── Rule-based moderation check (runs in browser, no server needed) ──
  const mod = Moderation.check(text);
  if (!mod.allowed) {
    showToast(mod.reason, 'error');
    // Show the reason under the text box too
    let errEl = document.getElementById('reviewError');
    if (!errEl) {
      errEl = document.createElement('p');
      errEl.id = 'reviewError';
      errEl.style.cssText = 'color:var(--accent-red);font-size:13px;margin-top:6px';
      document.getElementById('reviewText').after(errEl);
    }
    errEl.textContent = mod.reason;
    return;
  }

  // Clear any previous error
  const errEl = document.getElementById('reviewError');
  if (errEl) errEl.textContent = '';

  // Show warning but still allow submit
  if (mod.warning) showToast(mod.warning, 'info');

  try {
    await apiFetch('/reviews', {
      method: 'POST',
      body: JSON.stringify({ anime_id: animeId, rating: selectedRating, review_text: text })
    });
    showToast('Review submitted!', 'success');
    setTimeout(() => window.location.reload(), 800);
  } catch (err) { showToast(err.message, 'error'); }
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function safeJSON(val, fallback) {
  if (Array.isArray(val)) return val;
  try { return JSON.parse(val) || fallback; } catch { return fallback; }
}
