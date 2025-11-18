// assets/js/administrasi.js
(function () {
  const apiFetch = (path, options = {}) => {
    const base = window.__API_BASE__ || 'http://localhost:4000';
    const token = sessionStorage.getItem('token') || localStorage.getItem('token') || '';

    const headers =
      options.headers || (options.body instanceof FormData
        ? {} // biarkan browser set Content-Type
        : { 'Content-Type': 'application/json' });

    const finalHeaders = Object.assign(
      {},
      headers,
      token ? { Authorization: `Bearer ${token}` } : {},
    );

    return fetch(base + path, {
      ...options,
      headers: finalHeaders,
      credentials: 'include',
    });
  };

  // Konfigurasi kategori di frontend (sinkron dengan backend)
  const CATEGORY_CONFIG = {
    keluar: {
      label: 'Surat Keluar',
      apiPath: '/myppi-api/surat-keluar',
      addButtonIds: ['btnAddSuratKeluar'],
      tbodyIds: ['suratKeluarTbody', 'suratKeluarTbody2'],
    },
    memo: {
      label: 'Memo',
      apiPath: '/myppi-api/memo',
      addButtonIds: ['btnAddMemo'],
      tbodyIds: ['memoTbody'],
    },
    sk: {
      label: 'Surat Keputusan',
      apiPath: '/myppi-api/surat-keputusan',
      addButtonIds: ['btnAddSK'],
      tbodyIds: ['skTbody'],
    },
    st: {
      label: 'Surat Tugas',
      apiPath: '/myppi-api/surat-tugas',
      addButtonIds: ['btnAddST'],
      tbodyIds: ['stTbody'],
    },
    ba: {
      label: 'Berita Acara',
      apiPath: '/myppi-api/berita-acara',
      addButtonIds: ['btnAddBA'],
      tbodyIds: ['baTbody'],
    },
    kerjasama: {
      label: 'Surat Kerjasama',
      apiPath: '/myppi-api/surat-kerjasama',
      addButtonIds: ['btnAddKerjasama'],
      tbodyIds: ['kerjasamaTbody'],
    },
    masuk: {
      label: 'Surat Masuk',
      apiPath: '/myppi-api/surat-masuk',
      addButtonIds: ['btnAddMasuk'],
      tbodyIds: ['masukTbody'],
    },
  };

  // cache per kategori
  const caches = {};

  function formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function renderCategory(code) {
    const cfg = CATEGORY_CONFIG[code];
    if (!cfg) return;
    const rows = caches[code] || [];

    cfg.tbodyIds.forEach((id) => {
      const tbody = document.getElementById(id);
      if (!tbody) return;

      const isSemua = id === 'suratKeluarTbody'; // hanya table "Semua Surat"

      if (!rows.length) {
        const colspan = isSemua ? 6 : 5;
        tbody.innerHTML =
          `<tr><td colspan="${colspan}" style="text-align:center;padding:16px 0;">Belum ada data.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      rows.forEach((row) => {
        const tr = document.createElement('tr');

        const tdId = document.createElement('td');
        tdId.textContent = row.id;
        tr.appendChild(tdId);

        const tdNomor = document.createElement('td');
        tdNomor.textContent = row.nomorSurat;
        tr.appendChild(tdNomor);

        const tdPerihal = document.createElement('td');
        tdPerihal.textContent = row.perihal;
        tr.appendChild(tdPerihal);

        const tdTanggal = document.createElement('td');
        tdTanggal.textContent = formatDate(row.tanggalSurat);
        tr.appendChild(tdTanggal);

        const tdKepada = document.createElement('td');
        tdKepada.textContent = row.kepadaYth;
        tr.appendChild(tdKepada);

        if (isSemua) {
          const tdFile = document.createElement('td');
          if (row.filePath) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-mini';
            btn.innerHTML = '<i class="fa-solid fa-file-pdf"></i> Lihat';

            btn.addEventListener('click', () => {
              // Base API (bisa http://localhost:4000 atau http://localhost:4000/myppi-api)
              const apiBase = (window.__API_BASE__ || 'http://localhost:4000').replace(/\/+$/, '');
              // Untuk file, buang suffix /myppi-api kalau ada
              const fileBase = apiBase.replace(/\/myppi-api$/i, '');
            
              let rel = row.filePath || '';
              // normalisasi: backslash Windows -> slash URL, dan buang leading slash extra
              rel = rel.replace(/\\/g, '/').replace(/^\/+/, '');
            
              const url = rel.startsWith('http')
                ? rel
                : `${fileBase}/${rel}`;
            
              window.open(url, '_blank', 'noopener');
            });

            tdFile.appendChild(btn);
          } else {
            tdFile.textContent = '-';
          }
          tr.appendChild(tdFile);
        }

        tbody.appendChild(tr);
      });
    });
  }

  async function loadCategory(code) {
    const cfg = CATEGORY_CONFIG[code];
    if (!cfg) return;

    cfg.tbodyIds.forEach((id) => {
      const tbody = document.getElementById(id);
      if (!tbody) return;
      const isSemua = id === 'suratKeluarTbody';
      const colspan = isSemua ? 6 : 5;
      tbody.innerHTML =
        `<tr><td colspan="${colspan}" style="text-align:center;padding:16px 0;">Memuat data...</td></tr>`;
    });

    try {
      const res = await apiFetch(cfg.apiPath, { method: 'GET' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal memuat data');
      caches[code] = json.data || [];
      renderCategory(code);
    } catch (e) {
      console.error(e);
      cfg.tbodyIds.forEach((id) => {
        const tbody = document.getElementById(id);
        if (!tbody) return;
        const isSemua = id === 'suratKeluarTbody';
        const colspan = isSemua ? 6 : 5;
        tbody.innerHTML =
          `<tr><td colspan="${colspan}" style="text-align:center;padding:16px 0;">Gagal memuat data.</td></tr>`;
      });
    }
  }

  // ---------- Modal generik ----------
  let skModalBackdrop,
    skModalForm,
    skFile,
    skNomor,
    skPerihal,
    skTanggal,
    skKepada,
    btnSaveSk,
    btnCancelSk,
    btnCloseSk,
    modalTitle,
    modalSubtitle;

  let currentCategory = 'keluar';

  function openModalForCategory(code) {
    const cfg = CATEGORY_CONFIG[code];
    if (!cfg) return;
    currentCategory = code;

    if (!skModalBackdrop) return;
    skModalForm.reset();

    // default tanggal hari ini
    if (skTanggal) {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = `${today.getMonth() + 1}`.padStart(2, '0');
      const dd = `${today.getDate()}`.padStart(2, '0');
      skTanggal.value = `${yyyy}-${mm}-${dd}`;
    }

    if (modalTitle) modalTitle.textContent = `Tambah ${cfg.label}`;
    if (modalSubtitle) {
      modalSubtitle.textContent = `Lengkapi data ${cfg.label.toLowerCase()} yang akan disimpan ke arsip.`;
    }

    skModalBackdrop.classList.add('is-open');
    if (skFile) skFile.focus();
  }

  function closeModal() {
    if (!skModalBackdrop) return;
    skModalBackdrop.classList.remove('is-open');
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const cfg = CATEGORY_CONFIG[currentCategory];
    if (!cfg) {
      alert('Kategori tidak dikenal.');
      return;
    }

    const nomorSurat = skNomor.value.trim();
    const perihal = skPerihal.value.trim();
    const tanggalSurat = skTanggal.value;
    const kepadaYth = skKepada.value.trim();
    const file = skFile.files[0];

    if (!nomorSurat || !perihal || !tanggalSurat || !kepadaYth) {
      alert('Semua field wajib diisi.');
      return;
    }

    if (!file) {
      alert('File surat (PDF) wajib diunggah.');
      return;
    }

    const maxSize = 2 * 1024 * 1024;
    if (file.size > maxSize) {
      alert('Ukuran file maksimal 2 MB.');
      return;
    }
    if (file.type !== 'application/pdf') {
      alert('Format file harus PDF.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('nomorSurat', nomorSurat);
    formData.append('perihal', perihal);
    formData.append('tanggalSurat', tanggalSurat);
    formData.append('kepadaYth', kepadaYth);

    btnSaveSk.disabled = true;
    const prevLabel = btnSaveSk.textContent;
    btnSaveSk.textContent = 'Menyimpan...';

    try {
      const res = await apiFetch(cfg.apiPath, {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menyimpan data');

      closeModal();
      await loadCategory(currentCategory);
      // kalau kategori keluar, refresh juga tabel "Semua Surat"
      if (currentCategory === 'keluar') {
        await loadCategory('keluar');
      }
    } catch (err) {
      alert(err.message || 'Gagal menyimpan data');
    } finally {
      btnSaveSk.disabled = false;
      btnSaveSk.textContent = prevLabel;
    }
  }

  // ---------- Tab-tab di halaman ----------
  function switchAdminTab(tab) {
    const secArsip = document.getElementById('adminArsipSection');
    const secSurat = document.getElementById('adminSuratSection');

    if (secArsip && secSurat) {
      if (tab === 'arsip') {
        secArsip.style.display = '';
        secSurat.style.display = 'none';
      } else if (tab === 'surat') {
        secArsip.style.display = 'none';
        secSurat.style.display = '';
      }
    }

    document.querySelectorAll('.admin-nav-item').forEach((btn) => {
      if (btn.dataset.adminTab === tab) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });
  }

  function switchArsipTab(kind) {
    const allContentIds = [
      'arsipContentSemua',
      'arsipContentKeluar',
      'arsipContentMemo',
      'arsipContentSK',
      'arsipContentST',
      'arsipContentBA',
      'arsipContentKerjasama',
      'arsipContentMasuk',
    ];

    const mapping = {
      semua: 'arsipContentSemua',
      keluar: 'arsipContentKeluar',
      memo: 'arsipContentMemo',
      sk: 'arsipContentSK',
      st: 'arsipContentST',
      ba: 'arsipContentBA',
      kerjasama: 'arsipContentKerjasama',
      masuk: 'arsipContentMasuk',
    };

    allContentIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.display = 'none';
    });

    const targetId = mapping[kind] || 'arsipContentSemua';
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.style.display = '';

    document.querySelectorAll('.arsip-tab').forEach((btn) => {
      if (btn.dataset.arsipTab === kind) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });

    // Muat data ketika tab selain "semua" dipilih
    if (kind !== 'semua') {
      loadCategory(kind);
    }
  }

  function initAdministrasiPage() {
    // admin main tabs
    document.querySelectorAll('.admin-nav-item').forEach((btn) => {
      const tab = btn.dataset.adminTab;
      if (!tab || btn.disabled) return;
      btn.addEventListener('click', () => switchAdminTab(tab));
    });

    // arsip sub tabs
    document.querySelectorAll('.arsip-tab').forEach((btn) => {
      const kind = btn.dataset.arsipTab;
      if (!kind) return;
      btn.addEventListener('click', () => switchArsipTab(kind));
    });

    // modal refs
    skModalBackdrop = document.getElementById('skModalBackdrop');
    skModalForm = document.getElementById('skModalForm');
    skFile = document.getElementById('skFile');
    skNomor = document.getElementById('skNomor');
    skPerihal = document.getElementById('skPerihal');
    skTanggal = document.getElementById('skTanggal');
    skKepada = document.getElementById('skKepada');
    btnSaveSk = document.getElementById('btnSaveSk');
    btnCancelSk = document.getElementById('btnCancelSk');
    btnCloseSk = document.getElementById('btnCloseSkModal');
    modalTitle = document.getElementById('arsipModalTitle');
    modalSubtitle = document.getElementById('arsipModalSubtitle');

    // tombol tambah per kategori
    Object.entries(CATEGORY_CONFIG).forEach(([code, cfg]) => {
      (cfg.addButtonIds || []).forEach((id) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', () => openModalForCategory(code));
      });
    });

    if (btnCancelSk) {
      btnCancelSk.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal();
      });
    }
    if (btnCloseSk) {
      btnCloseSk.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal();
      });
    }

    if (skModalBackdrop) {
      skModalBackdrop.addEventListener('click', (e) => {
        if (e.target === skModalBackdrop) closeModal();
      });
    }

    if (skModalForm) {
      skModalForm.addEventListener('submit', handleSubmit);
    }

    // default: Arsip + tab "Semua Surat"
    switchAdminTab('arsip');
    switchArsipTab('semua');

    // muat data awal untuk Surat Keluar (dipakai juga di "Semua Surat")
    loadCategory('keluar');
  }

  window.initAdministrasiPage = initAdministrasiPage;
})();
