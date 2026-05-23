// admin.js — shared utilities for all admin pages

function getAdminUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}
function getAdminToken() { return localStorage.getItem('token'); }
 

function requireAdmin() {
  const user = getAdminUser();
  if (!user || user.role !== 'admin') {
    window.location.href = '/admin/admin-login.html';
  }
}

function adminLogout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/admin/admin-login.html';
}

async function adminFetch(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...opts.headers };
  const token = getAdminToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(path, { ...opts, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function adminToast(msg, type = 'info') {
  let t = document.getElementById('adminToast');
  if (!t) return;
  t.textContent = msg;
  t.style.borderLeftColor = type === 'error' ? '#e02d2d'
    : type === 'success' ? '#16a34a' : '#00d4c8';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3200);
}

// Highlight active sidebar link
document.querySelectorAll('.sidebar-link').forEach(link => {
  if (link.href === window.location.href) link.classList.add('active');
  else link.classList.remove('active');
});
