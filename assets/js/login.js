// assets/js/login.js
const API_BASE = (window.__API_BASE__ || 'http://localhost:4000').replace(/\/+$/, '');

async function cekSudahLogin() {
  try {
    const res = await fetch(`${API_BASE}/api/me`, { credentials: 'include' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.user) {
      sessionStorage.setItem('user', JSON.stringify(data.user));
      window.location.href = 'index.html#/akun';
    }
  } catch (e) {
    // abaikan error ini, user belum login
  }
}

async function doLogin(username, password, remember) {
  const res = await fetch(`${API_BASE}/api/login`, {
    method: 'POST',
    credentials: 'include', // penting: kirim & terima cookie
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, remember }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg = data.message || data.error || 'Login gagal';
    throw new Error(msg);
  }

  const data = await res.json();
  const user = data.user || {};
  const token = data.token || '';

  // Simpan info user + token
  sessionStorage.setItem('user', JSON.stringify(user));
  if (token) {
    sessionStorage.setItem('token', token);
    if (remember) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  if (remember) {
    localStorage.setItem('remember', '1');
  } else {
    localStorage.removeItem('remember');
  }

  window.location.href = 'index.html#/akun';
}

async function onSubmitLogin(event) {
  event.preventDefault();
  const form = event.target;

  const username = (form.username?.value || '').trim();
  const password = form.password?.value || '';
  const remember = !!form.rememberMe?.checked;

  const btn = form.querySelector('button[type="submit"]');
  const prev = btn ? btn.textContent : null;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Memproses...';
  }

  try {
    await doLogin(username, password, remember);
  } catch (err) {
    console.error(err);
    alert(err.message || 'Terjadi kesalahan saat login');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prev || 'Masuk';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  if (form) {
    form.addEventListener('submit', onSubmitLogin);
  }
  cekSudahLogin();
});
