// assets/js/users.js
(function () {
  const apiFetch = (path, options = {}) => {
    if (typeof window.apiFetch === 'function') return window.apiFetch(path, options);
    const base = window.__API_BASE__ || 'http://localhost:4000';
    const token = sessionStorage.getItem('token') || localStorage.getItem('token') || '';
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {},
      token ? { Authorization: `Bearer ${token}` } : {},
    );
    return fetch(base + path, {
      ...options,
      headers,
      credentials: 'include',
    });
  };

  let usersCache = [];
  let currentMode = 'create';
  let currentEditId = null;

  function roleLabel(role) {
    if (role === 'superadmin') return 'Superadmin';
    if (role === 'admin') return 'Admin';
    return 'User';
  }

  function makeRow(user, openModal, handleDelete) {
    const tr = document.createElement('tr');
    tr.dataset.id = user.id;

    const tdId = document.createElement('td');
    tdId.textContent = user.id;
    tr.appendChild(tdId);

    const tdUser = document.createElement('td');
    tdUser.innerHTML = `<div style="display:flex;flex-direction:column;gap:2px;">
      <span style="font-weight:600;">${user.username}</span>
      <span style="font-size:.78rem;color:#667085;">${user.email || '-'}</span>
    </div>`;
    tr.appendChild(tdUser);

    const tdRole = document.createElement('td');
    const chip = document.createElement('span');
    chip.className = 'chip-role';
    chip.dataset.role = user.role;
    chip.textContent = roleLabel(user.role);
    tdRole.appendChild(chip);
    tr.appendChild(tdRole);

    const tdStatus = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge-status';
    badge.dataset.active = user.isActive ? 'true' : 'false';
    badge.textContent = user.isActive ? 'Aktif' : 'Nonaktif';
    tdStatus.appendChild(badge);
    tr.appendChild(tdStatus);

    const tdAction = document.createElement('td');
    tdAction.style.whiteSpace = 'nowrap';

    const btnEdit = document.createElement('button');
    btnEdit.type = 'button';
    btnEdit.className = 'btn-mini';
    btnEdit.textContent = 'Edit';
    btnEdit.addEventListener('click', () => openModal('edit', user));

    const btnDelete = document.createElement('button');
    btnDelete.type = 'button';
    btnDelete.className = 'btn-mini-danger';
    btnDelete.textContent = 'Hapus';
    btnDelete.style.marginLeft = '6px';
    btnDelete.addEventListener('click', () => handleDelete(user));

    tdAction.appendChild(btnEdit);
    tdAction.appendChild(btnDelete);
    tr.appendChild(tdAction);

    return tr;
  }

  async function loadUsers() {
    const tbody = document.getElementById('usersTbody');
    if (!tbody) return;
    tbody.innerHTML =
      '<tr><td colspan="5" style="text-align:center;padding:16px 0;">Memuat data...</td></tr>';

    try {
      const res = await apiFetch('/myppi-api/users');
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal memuat data');
      const rows = json.data || [];
      usersCache = rows;
      tbody.innerHTML = '';

      if (!rows.length) {
        tbody.innerHTML =
          '<tr><td colspan="5" style="text-align:center;padding:16px 0;">Belum ada akun.</td></tr>';
        return;
      }

      rows.forEach((u) =>
        tbody.appendChild(makeRow(u, openUserModal, handleDeleteUser)),
      );
    } catch (e) {
      console.error(e);
      tbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;padding:16px 0;">Gagal memuat data.</td></tr>';
    }
  }

  // ===== MODAL =====

  let modalBackdrop, modalForm, modalTitle, modalSubtitle;
  let mIdRow, mIdDisplay, mUsername, mEmail, mRole, mIsActive, mPassword, mStatusText, mPasswordHint;
  let btnSave, btnCancel, btnClose;

  function syncStatusLabel() {
    if (!mIsActive || !mStatusText) return;
    mStatusText.textContent = mIsActive.checked ? 'Aktif' : 'Nonaktif';
  }

  function openUserModal(mode, user) {
    currentMode = mode;
    currentEditId = user ? user.id : null;

    if (!modalBackdrop) return;

    if (mode === 'create') {
      modalTitle.textContent = 'Tambah Akun';
      modalSubtitle.textContent = 'Buat akun baru untuk portal internal MyPPI.';
      mIdRow.style.display = 'none';
      mUsername.value = '';
      mEmail.value = '';
      mRole.value = 'user';
      mIsActive.checked = true;
      mPassword.value = '';
      mPassword.required = true;
      mPasswordHint.textContent =
        'Untuk tambah akun: wajib diisi. Untuk edit akun: kosongkan jika tidak ingin ganti password.';
    } else {
      modalTitle.textContent = 'Edit Akun';
      modalSubtitle.textContent = 'Perbarui data akun, role, status dan password.';
      if (user) {
        mIdRow.style.display = '';
        mIdDisplay.textContent = `#${user.id}`;
        mUsername.value = user.username || '';
        mEmail.value = user.email || '';
        mRole.value = user.role || 'user';
        mIsActive.checked = !!user.isActive;
        mPassword.value = '';
        mPassword.required = false;
        mPasswordHint.textContent =
          'Kosongkan field password jika tidak ingin mengganti password akun ini.';
      }
    }

    syncStatusLabel();
    modalForm.dataset.mode = mode;
    modalBackdrop.classList.add('is-open');
    mUsername.focus();
  }

  function closeUserModal() {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove('is-open');
    modalForm.reset();
    currentEditId = null;
    currentMode = 'create';
  }

  async function handleDeleteUser(user) {
    if (!confirm(`Hapus akun "${user.username}"? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }
    try {
      const res = await apiFetch(`/myppi-api/users/${user.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.message || 'Gagal menghapus akun');
      }
      await loadUsers();
    } catch (e) {
      alert(e.message || 'Gagal menghapus akun');
    }
  }

  async function handleSubmitModal(e) {
    e.preventDefault();

    const mode = modalForm.dataset.mode || 'create';
    const username = mUsername.value.trim();
    const email = mEmail.value.trim();
    const role = mRole.value;
    const isActive = mIsActive.checked;
    const password = mPassword.value;

    if (!username) {
      alert('Username wajib diisi.');
      return;
    }

    if (mode === 'create' && !password) {
      alert('Password wajib diisi untuk akun baru.');
      return;
    }

    const payload = {
      username,
      email: email || null,
      role,
      isActive,
    };
    if (password) {
      payload.password = password;
    }

    btnSave.disabled = true;
    const prevLabel = btnSave.textContent;
    btnSave.textContent = 'Menyimpan...';

    try {
      let res, json;
      if (mode === 'create') {
        res = await apiFetch('/myppi-api/users', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        res = await apiFetch(`/myppi-api/users/${currentEditId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan akun');

      closeUserModal();
      await loadUsers();
    } catch (e) {
      alert(e.message || 'Gagal menyimpan akun');
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = prevLabel;
    }
  }

  function initUsersPage() {
    // ambil referensi modal elemen
    modalBackdrop = document.getElementById('userModalBackdrop');
    modalForm = document.getElementById('userModalForm');
    modalTitle = document.getElementById('userModalTitle');
    modalSubtitle = document.getElementById('userModalSubtitle');
    mIdRow = document.getElementById('mIdRow');
    mIdDisplay = document.getElementById('mIdDisplay');
    mUsername = document.getElementById('mUsername');
    mEmail = document.getElementById('mEmail');
    mRole = document.getElementById('mRole');
    mIsActive = document.getElementById('mIsActive');
    mPassword = document.getElementById('mPassword');
    mStatusText = document.getElementById('mStatusText');
    mPasswordHint = document.getElementById('mPasswordHint');
    btnSave = document.getElementById('btnSaveUser');
    btnCancel = document.getElementById('btnCancelUser');
    btnClose = document.getElementById('btnCloseUserModal');

    const btnAdd = document.getElementById('btnAddUser');

    if (btnAdd) {
      btnAdd.addEventListener('click', () => openUserModal('create', null));
    }

    if (mIsActive) {
      mIsActive.addEventListener('change', syncStatusLabel);
    }

    if (modalForm) {
      modalForm.addEventListener('submit', handleSubmitModal);
    }
    if (btnCancel) {
      btnCancel.addEventListener('click', (e) => {
        e.preventDefault();
        closeUserModal();
      });
    }
    if (btnClose) {
      btnClose.addEventListener('click', (e) => {
        e.preventDefault();
        closeUserModal();
      });
    }

    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', (e) => {
        if (e.target === modalBackdrop) {
          closeUserModal();
        }
      });
    }

    loadUsers();
  }

  window.initUsersPage = initUsersPage;
})();
