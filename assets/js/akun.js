// assets/js/akun.js
(function () {
  // Helper apiFetch: gunakan milik router bila ada
  const apiFetch = (path, options = {}) => {
    if (typeof window.apiFetch === "function") return window.apiFetch(path, options);
    const base = (window.__API_BASE__ || "http://localhost:4000").replace(/\/+$/,'');
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    return fetch(base + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  };

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val ?? "-";
  }

  // Dipanggil router.js setelah akun.html dimuat
  window.initAkunPage = async function () {
    // state awal
    setText("namaAkun", "Memuat...");
    setText("jabatanAkun", "Memuat...");
    setText("emailAkun", "Memuat...");
    setText("terakhirLogin", "Memuat...");

    try {
      // Ambil profil dari API
      const r = await apiFetch("/api/me");
      const j = await r.json();
      if (!j.ok) throw new Error(j.message || "gagal memuat profil");
      const u = j.user || {};

      const name    = u.name || u.username || "-";
      const jabatan = u.jabatan || (
        u.role === "superadmin" ? "Superadmin" :
        u.role === "admin"      ? "Admin" :
                                  "Staff Administrasi"
      );
      const email   = u.email || "-";
      // Jika nanti kamu kirim last_login dari backend, taruh di sini.
      const lastLogin = "-";

      setText("namaAkun", name);
      setText("jabatanAkun", jabatan);
      setText("emailAkun", email);
      setText("terakhirLogin", lastLogin);

      // Sinkronkan topbar
      const userNameSpan = document.getElementById("userName");
      if (userNameSpan) userNameSpan.textContent = `${u.username || name} (${u.role || "user"})`;

      // Expose untuk modul lain bila perlu
      window.CURRENT_USER_ID = u.id || null;

      // Cache ringan (opsional)
      try { localStorage.setItem("user", JSON.stringify(u)); } catch {}
    } catch (e) {
      console.error("Gagal memuat profil:", e);
      setText("namaAkun", "-");
      setText("jabatanAkun", "-");
      setText("emailAkun", "-");
      setText("terakhirLogin", "-");
    }
  };
})();
