// assets/js/kta.js
(function () {
  const PAGE_SIZE = 25;

  // Pakai helper global dari router jika ada
  const apiFetch = (path, options = {}) => {
    if (typeof window.apiFetch === "function") return window.apiFetch(path, options);
    const base = (window.__API_BASE__ || "http://localhost:4000").replace(/\/+$/,'');
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return fetch(base + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  };

  // elemen & state diset saat init karena HTML baru di-inject
  let els = {};
  const state = { page: 1, search: "", filterField: "", filterValue: "", totalPages: 1 };

  const mapStatusKepeg = { 1:"PNS/ASN", 2:"BUMN/BUMD", 3:"Pejabat Negara", 4:"Lainnya" };
  const mapStatusOrg   = { 0:"DPN",1:"Provinsi",2:"Kabupaten/Kota",3:"Kecamatan",4:"Desa",5:"Anggota",6:"Anggota Luar Biasa",7:"Anggota Kehormatan",8:"K/L Non Kementerian" };

  const text = (s) => document.createTextNode(s ?? "-");

  function setLoading() {
    els.tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6; td.style.textAlign = "center";
    td.append(text("Memuat data..."));
    tr.append(td); els.tbody.append(tr);
  }

  function renderRows(rows) {
    els.tbody.innerHTML = "";
    if (!rows || rows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6; td.style.textAlign = "center";
      td.append(text("Belum ada data."));
      tr.append(td); els.tbody.append(tr);
      return;
    }
    for (const r of rows) {
      const tr = document.createElement("tr");

      const tdNo = document.createElement("td"); tdNo.append(text(r.nomorAnggota || "-")); tr.append(tdNo);
      const tdNm = document.createElement("td"); tdNm.append(text(r.nama || "-")); tr.append(tdNm);
      const tdPr = document.createElement("td"); tdPr.append(text(r.provinsi || "-")); tr.append(tdPr);
      const tdJK = document.createElement("td"); tdJK.append(text(r.jk === "L" ? "Laki-laki" : r.jk === "P" ? "Perempuan" : "-")); tr.append(tdJK);
      const tdKp = document.createElement("td"); tdKp.append(text(mapStatusKepeg[r.statusKepegawaian] ?? r.statusKepegawaian ?? "-")); tr.append(tdKp);
      const tdOg = document.createElement("td"); tdOg.append(text(mapStatusOrg[r.statusOrganisasi] ?? r.statusOrganisasi ?? "-")); tr.append(tdOg);

      els.tbody.append(tr);
    }
  }

  function renderPagination(page, totalPages) {
    els.pagination.innerHTML = "";
    if (totalPages <= 1) return;
    const btn = (label, p, disabled = false, active = false) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      if (active) b.classList.add("active");
      if (disabled) b.disabled = true;
      b.addEventListener("click", () => {
        if (!disabled && state.page !== p) { state.page = p; load(); }
      });
      return b;
    };
    els.pagination.append(btn("«", Math.max(1, page - 1), page === 1));
    const windowSize = 5;
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    let end = Math.min(totalPages, start + windowSize - 1);
    if (end - start + 1 < windowSize) start = Math.max(1, end - windowSize + 1);
    if (start > 1) els.pagination.append(btn("1", 1, false, page === 1));
    if (start > 2) els.pagination.append(btn("…", start - 1, true));
    for (let p = start; p <= end; p++) els.pagination.append(btn(String(p), p, false, p === page));
    if (end < totalPages - 1) els.pagination.append(btn("…", end + 1, true));
    if (end < totalPages) els.pagination.append(btn(String(totalPages), totalPages, false, page === totalPages));
    els.pagination.append(btn("»", Math.min(totalPages, page + 1), page === totalPages));
  }

  async function fetchProvinsiOptions() {
    try {
      const r = await apiFetch(`/myppi-api/anggota/provinsi`);
      const j = await r.json();
      if (!j.ok) return;
      const list = j.data || [];
      els.filterValue.innerHTML = `<option value="">Pilih nilai…</option>`;
      for (const prov of list) {
        const opt = document.createElement("option");
        opt.value = prov; opt.textContent = prov;
        els.filterValue.append(opt);
      }
    } catch {}
  }

  async function load() {
    setLoading();
    const params = new URLSearchParams();
    params.set("page", String(state.page));
    params.set("limit", String(PAGE_SIZE));
    if (state.search.trim()) params.set("search", state.search.trim());

    // dukungan filter di backend:
    // ?field=provinsi&value=BANTEN   /   ?field=status_org&value=0
    if (state.filterField && state.filterValue) {
      params.set("field", state.filterField);
      params.set("value", state.filterValue);
    }
    try {
      const r = await apiFetch(`/myppi-api/anggota?` + params.toString());
      const j = await r.json();
      if (!j.ok) throw new Error("API not ok");
      renderRows(j.data);
      state.totalPages = j.totalPages || 1;
      renderPagination(j.page || 1, state.totalPages);
    } catch (e) {
      els.tbody.innerHTML = "";
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6; td.style.textAlign = "center";
      td.append(document.createTextNode("Gagal memuat data."));
      tr.append(td); els.tbody.append(tr);
    }
  }

  const debounce = (fn, wait=350) => {
    let t=0; return (...a)=>{clearTimeout(t); t=setTimeout(()=>fn(...a), wait);};
  };

  // === init dipanggil router ===
  window.initKtaPage = async function () {
    // Ambil elemen setelah HTML disuntikkan
    els = {
      tbody: document.getElementById("ktaTableBody"),
      pagination: document.getElementById("ktaPagination"),
      search: document.getElementById("ktaSearch"),
      filterField: document.getElementById("ktaFilterField"), // select pertama (Tidak ada/Provinsi/Kepeg/Org/JK)
      filterValue: document.getElementById("ktaFilterValue"), // select kedua: nilai
    };

    // Safety jika id tidak ada
    if (!els.tbody) return;

    // Event: search
    if (els.search) {
      els.search.addEventListener("input", debounce((e) => {
        state.search = e.target.value || "";
        state.page = 1; load();
      }, 350));
    }

    // Event: pilih field filter
    if (els.filterField && els.filterValue) {
      els.filterField.addEventListener("change", async (e) => {
        state.filterField = e.target.value || "";
        state.filterValue = "";
        state.page = 1;

        // Reset & isi opsi sesuai field
        els.filterValue.innerHTML = `<option value="">Pilih nilai…</option>`;
        els.filterValue.disabled = !state.filterField;

        // Provinsi ambil dari API; lainnya dibangun statis
        if (state.filterField === "provinsi") {
          els.filterValue.disabled = false;
          await fetchProvinsiOptions();
        } else if (state.filterField === "status_kepeg") {
          els.filterValue.disabled = false;
          for (const [k,v] of Object.entries(mapStatusKepeg)) {
            const o = document.createElement("option"); o.value = k; o.textContent = v; els.filterValue.append(o);
          }
        } else if (state.filterField === "status_org") {
          els.filterValue.disabled = false;
          for (const [k,v] of Object.entries(mapStatusOrg)) {
            const o = document.createElement("option"); o.value = k; o.textContent = v; els.filterValue.append(o);
          }
        } else if (state.filterField === "jk") {
          els.filterValue.disabled = false;
          els.filterValue.innerHTML = `
            <option value="">Pilih nilai…</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          `;
        }
        // Jika "Tidak ada", biarkan kosong
        load();
      });

      // Event: pilih nilai filter
      els.filterValue.addEventListener("change", (e) => {
        state.filterValue = e.target.value || "";
        state.page = 1; load();
      });
    }

    // Kick-off
    await load();
  };
})();
