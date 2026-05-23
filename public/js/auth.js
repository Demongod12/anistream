// auth.js — handles login / register form switching and submission

const params = new URLSearchParams(window.location.search);
const isRegister = params.get('mode') === 'register';

const formTitle    = document.querySelector('.auth-form h2');
const formSubtitle = document.querySelector('.auth-form .subtitle');
const submitBtn    = document.getElementById('loginBtn');
const switchLink   = document.querySelector('.auth-switch');
const errorEl      = document.getElementById('formError');

// Dynamically inject register fields if needed
if (isRegister) {
  formTitle.textContent = 'Create Account';
  formSubtitle.textContent = 'Join AniStream and start tracking anime';
  submitBtn.textContent = 'Register';
  switchLink.innerHTML = 'Already have an account? <a href="/login.html">Sign in</a>';

  // Insert username field before email
  const emailGroup = document.querySelector('.form-group');
  const usernameGroup = document.createElement('div');
  usernameGroup.className = 'form-group';
  usernameGroup.innerHTML = `
    <label for="username">Username</label>
    <input type="text" id="username" placeholder="coolotaku99" autocomplete="username">
  `;
  emailGroup.parentNode.insertBefore(usernameGroup, emailGroup);
}

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.classList.add('visible');
}
function clearError() {
  errorEl.classList.remove('visible');
}

submitBtn.addEventListener('click', async () => {
  clearError();
  const email    = document.getElementById('email')?.value.trim();
  const password = document.getElementById('password')?.value;
  const username = document.getElementById('username')?.value.trim();

  if (!email || !password) return showError('Please fill all fields.');
  if (isRegister && !username) return showError('Username is required.');

  submitBtn.disabled = true;
  submitBtn.textContent = isRegister ? 'Creating account…' : 'Signing in…';

  try {
    const endpoint = isRegister ? '/register' : '/login';
    const body = isRegister ? { username, email, password } : { email, password };

    const data = await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    });

    Auth.login(data.token, data.user);
    showToast('Welcome to AniStream!', 'success');

    // Redirect: admin → dashboard, saved URL, or home
    const savedUrl = sessionStorage.getItem('redirect_after_login');
    sessionStorage.removeItem('redirect_after_login');

    setTimeout(() => {
      if (data.user.role === 'admin') window.location.href = '/admin/dashboard.html';
      else if (savedUrl && !savedUrl.includes('login.html')) window.location.href = savedUrl;
      else window.location.href = '/';
    }, 600);

  } catch (err) {
    showError(err.message);
    submitBtn.disabled = false;
    submitBtn.textContent = isRegister ? 'Register' : 'Sign In';
  }
});

// Allow Enter key to submit
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') submitBtn.click();
});

// If already logged in, redirect
if (Auth.isLoggedIn()) window.location.href = '/';
