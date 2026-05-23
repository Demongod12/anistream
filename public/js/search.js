// search.js

let currentPage = 1;
const LIMIT = 24;

// ─── Set page title based on URL param ────────────────────────────────────
const urlP = new URLSearchParams(window.location.search);
const titleMap = {
  'Airing':   'Ongoing Anime',
  'Upcoming': 'Upcoming Anime',
  'Finished': 'Finished Anime',
};
const statusParam = urlP.get('status') || '';
const titleText = titleMap[statusParam] || (urlP.get('q') ? `Search: "${urlP.get('q')}"` : 'Browse Anime');
document.title = `${titleText} — AniStream`;
const titleEl = document.getElementById('searchPageTitleText');
if (titleEl) titleEl.textContent = titleText;

// Highlight correct nav link
document.querySelectorAll('.nav-links a').forEach(a => {
  a.classList.remove('active');
  const href = a.getAttribute('href');
  if (statusParam === 'Airing'   && href?.includes('Airing'))   a.classList.add('active');
  if (statusParam === 'Upcoming' && href?.includes('Upcoming')) a.classList.add('active');
  if (!statusParam && !urlP.get('q') && href === '/search.html') a.classList.add('active');
});

// Populate year dropdown
const yearSel = document.getElementById('filterYear');
const curYear = new Date().getFullYear();
for (let y = curYear + 1; y >= 1990; y--) {
  yearSel.innerHTML += `<option value="${y}">${y}</option>`;
}

// Read URL params and pre-fill filters
const urlP = new URLSearchParams(window.location.search);
if (urlP.get('q'))      document.getElementById('searchInput').value = urlP.get('q');
if (urlP.get('status')) document.getElementById('filterStatus').value = urlP.get('status');
if (urlP.get('type'))   document.getElementById('filterType').value   = urlP.get('type');
if (urlP.get('genre'))  document.getElementById('filterGenre').value  = urlP.get('genre');
if (urlP.get('season')) document.getElementById('filterSeason').value = urlP.get('season');
if (urlP.get('year'))   document.getElementById('filterYear').value   = urlP.get('year');

// ─── Fetch & render ────────────────────────────────────────────────────────

async function doSearch(page = 1) {
  currentPage = page;
  const q      = document.getElementById('searchInput').value.trim();
  const status = document.getElementById('filterStatus').value;
  const type   = document.getElementById('filterType').value;
  const genre  = document.getElementById('filterGenre').value;
  const season = document.getElementById('filterSeason').value;
  const year   = document.getElementById('filterYear').value;

  const params = new URLSearchParams({ page, limit: LIMIT });
  if (q)      params.set('q', q);
  if (status) params.set('status', status);
  if (type)   params.set('type', type);
  if (genre)  params.set('genre', genre);
  if (season) params.set('season', season);
  if (year)   params.set('year', year);

  // Update URL without reload
  const newUrl = q || status || type || genre
    ? `/search.html?${params.toString()}`
    : '/search.html';
  history.replaceState(null, '', newUrl);

  const gridEl   = document.getElementById('resultsGrid');
  const countEl  = document.getElementById('resultsCount');
  gridEl.innerHTML = '<div class="loading-center" style="grid-column:1/-1"><div class="spinner"></div></div>';

  try {
    // Use search endpoint if there's a text query, else browse endpoint
    const endpoint = q
      ? `/search?${params.toString()}`
      : `/anime?${params.toString()}`;

    const data = await apiFetch(endpoint);
    const list  = data.data || data;
    const total = data.total || list.length;

    countEl.innerHTML = `Showing <strong>${list.length}</strong> of <strong>${total}</strong> results`;
    renderGrid('resultsGrid', list);
    renderPagination('pagination', total, page, LIMIT, doSearch);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <h3>Something went wrong</h3><p>${err.message}</p>
    </div>`;
  }
}

// ─── Event listeners ───────────────────────────────────────────────────────

let searchTimer;
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => doSearch(1), 500);
});

['filterStatus','filterType','filterGenre','filterSeason','filterYear'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => doSearch(1));
});

// Initial load
doSearch(1);
