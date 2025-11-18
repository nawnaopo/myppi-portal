// assets/js/router.js
(function () {
  const API_BASE = (window.__API_BASE__ || 'http://localhost:4000').replace(/\/+$/, '');

  function isAbs(url) {
    return /^https?:\/\//i.test(url);
  }

  function readUserFromStorage() {
    const raw = sessionStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function setAuthContext(user) {
    const ctx = {
      user: user || {},
      username: (user && user.username) || 'User',
      role: (user && user.role) || 'user',
    };
    window.__AUTH__ = ctx;

    // Update nama user di topbar
    const spanName = document.getElementById('userName');
    if (spanName) {
      const labelRole =
        ctx.role === 'superadmin' ? 'Superadmin' :
        ctx.role === 'admin'      ? 'Admin' :
                                    'User';
      spanName.textContent = ctx.username + ' (' + labelRole + ')';
    }

    // Menu "Ubah Akun" hanya untuk superadmin
    const menuUsers = document.getElementById('menuUsers');
    if (menuUsers) {
      menuUsers.style.display = ctx.role === 'superadmin' ? '' : 'none';
    }

    return ctx;
  }

  async function fetchMeFromServer() {
    const res = await fetch(`${API_BASE}/api/me`, { credentials: 'include' });
    if (!res.ok) throw new Error('unauthorized');
    const data = await res.json();
    const user = data.user || {};
    sessionStorage.setItem('user', JSON.stringify(user));
    return setAuthContext(user);
  }

  async function ensureAuth() {
    if (window.__AUTH__) return window.__AUTH__;
    const user = readUserFromStorage();
    if (user) return setAuthContext(user);

    try {
      return await fetchMeFromServer();
    } catch (e) {
      window.location.href = 'login.html';
      throw e;
    }
  }

  async function doLogout() {
    try {
      await fetch(`${API_BASE}/api/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (e) {
      // abaikan error logout
    }
    sessionStorage.clear();
    localStorage.removeItem('remember');
    window.__AUTH__ = null;
    window.location.href = 'login.html';
  }

  // Helper global untuk fetch API
  window.apiFetch = async function (url, options = {}) {
    await ensureAuth();

    const target = isAbs(url)
      ? url
      : API_BASE + (url.startsWith('/') ? url : `/${url}`);

    // baca token dari storage (fallback jika cookie tidak kebaca)
    const token =
      sessionStorage.getItem('token') || localStorage.getItem('token') || '';

    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {},
      token ? { Authorization: `Bearer ${token}` } : {},
    );

    const res = await fetch(target, {
      ...options,
      headers,
      credentials: 'include', // kirim cookie juga
    });

    if (res.status === 401) {
      await doLogout();
      throw new Error('Sesi berakhir. Silakan login ulang.');
    }

    return res;
  };

  const routes = {
    '': 'pages/akun.html',
    '#/akun': 'pages/akun.html',
    '#/formulir': 'pages/formulir.html',
    '#/kta': 'pages/kta.html',
    '#/administrasi': 'pages/administrasi.html',
    '#/users': 'pages/users.html'
  };

  function setActiveNav(hash) {
    document.querySelectorAll('.nav-item[data-route]').forEach((el) => {
      const expected = '#/' + el.dataset.route;
      el.classList.toggle('active', expected === hash);
    });
  }

  async function loadPage() {
    const hash = window.location.hash || '#/akun';

    if (hash === '#/logout') {
      await doLogout();
      return;
    }

    try {
      await ensureAuth();
    } catch {
      return; // sudah diarahkan ke login
    }

    const path = routes[hash] || routes['#/akun'];
    const app = document.getElementById('app');
    if (!app) return;

    app.innerHTML = '<p>Memuat...</p>';

    try {
      const res = await fetch(path);
      const html = await res.text();
      app.innerHTML = html;
      setActiveNav(hash);

      // panggil init page sesuai route
      if (hash === '' || hash === '#/akun') {
        if (typeof window.initAkunPage === 'function') {
          await window.initAkunPage();
        }
      } else if (hash === '#/kta') {
        if (typeof window.initKtaPage === 'function') {
          await window.initKtaPage();
        }
      } else if (hash === '#/administrasi') {
        if (typeof window.initAdministrasiPage === 'function') {
          await window.initAdministrasiPage();
        }
      } else if (hash === '#/users') {
        if (typeof window.initUsersPage === 'function') {
          await window.initUsersPage();
        }
      }
      // '#/formulir' tidak perlu init khusus
    } catch (e) {
      console.error(e);
      app.innerHTML = '<p>Gagal memuat halaman.</p>';
    }
  }

  window.addEventListener('hashchange', loadPage);
  window.addEventListener('DOMContentLoaded', loadPage);

  // Klik logout di sidebar
  document.addEventListener('click', (e) => {
    const logoutLink = e.target.closest && e.target.closest('.logout .nav-item');
    if (logoutLink) {
      e.preventDefault();
      doLogout();
    }
  });
})();
