// === BASE URL BACKEND ===
const API_BASE = "http://localhost:4000";

(function(){
  console.info('[formulir] script loaded');

  // --- Toast UI ---
  (function initToast(){
    if (document.getElementById("toast-style")) return;
    const style = document.createElement("style");
    style.id = "toast-style";
    style.textContent = `
    #toast-container{position:fixed;top:20px;right:20px;display:flex;flex-direction:column;gap:10px;z-index:9999;}
    .toast{min-width:260px;max-width:380px;padding:12px 14px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);
      color:#0a0a0a;background:#fff;border-left:6px solid #6b7280;font-size:14px;line-height:1.35;
      opacity:0;transform:translateY(-8px);animation:toast-in .18s ease-out forwards;}
    .toast.success{border-color:#10b981;} .toast.error{border-color:#ef4444;} .toast.info{border-color:#3b82f6;}
    .toast .title{font-weight:700;margin-right:6px;}
    @keyframes toast-in{to{opacity:1;transform:translateY(0);}}
    @keyframes toast-out{to{opacity:0;transform:translateY(-8px);}}
    .invalid{outline:none!important;border-color:#ef4444!important;box-shadow:0 0 0 3px rgba(239,68,68,.15)!important;}
    `;
    document.head.appendChild(style);
    const cont = document.createElement("div");
    cont.id = "toast-container";
    document.body.appendChild(cont);
  })();

  function toast(msg,type="info",title){
    const c=document.getElementById("toast-container"); if(!c) return alert(msg);
    const el=document.createElement("div");
    el.className=`toast ${type}`;
    el.innerHTML=`<span class="title">${title||(type==="error"?"Peringatan":type==="success"?"Berhasil":"Info")}</span>${msg}`;
    c.appendChild(el);
    setTimeout(()=>{el.style.animation="toast-out .16s ease-in forwards";setTimeout(()=>el.remove(),180);},3000);
  }

  const el=(id)=>document.getElementById(id);
  function digitsOnly(s){return String(s||"").replace(/\D+/g,"");}

  function markInvalidRequired(){
    const ids=["nama","nik","provinsi","kabkota","kecamatan","desa","jk","tglLahir","alamat","instansi","statusKepegawaian","statusOrganisasi","telp"];
    for(const id of ids){const node=el(id);if(!node)continue;if(!node.value||String(node.value).trim()==="")node.classList.add("invalid");else node.classList.remove("invalid");}
  }

  function requiredFilled(){
    const ids=["nama","nik","provinsi","kabkota","kecamatan","desa","jk","tglLahir","alamat","instansi","statusKepegawaian","statusOrganisasi","telp"];
    for(const id of ids){const node=el(id);if(!node||!node.value||String(node.value).trim()==="")return false;}
    const nik=digitsOnly(el("nik")&&el("nik").value);if(!nik||nik.length<6)return false;
    return true;
  }

  function buildPrefix(){
    const nik=digitsOnly(el("nik")&&el("nik").value);
    const first6=nik.slice(0,6);
    const sk=(el("statusKepegawaian")&&el("statusKepegawaian").value)||"";
    const so=(el("statusOrganisasi")&&el("statusOrganisasi").value)||"";
    return first6+sk+so;
  }

  async function fetchNextSuffixFromAPI(prefix){
    try{
      const res = window.apiFetch
        ? await window.apiFetch(`/myppi-api/next-suffix?prefix=${encodeURIComponent(prefix)}`)
        : await fetch(`${API_BASE}/myppi-api/next-suffix?prefix=${encodeURIComponent(prefix)}`, {
        credentials: "include",
      });

      if(!res.ok)throw new Error("HTTP "+res.status);
      const data=await res.json();
      if(data&&data.nextSuffix)return String(data.nextSuffix).padStart(3,"0");
    }catch(e){console.warn("next-suffix error",e);}
    return null;
  }

  function getNextSuffixFromLocal(prefix){
    const key="anggotaNumbers";const raw=localStorage.getItem(key);const list=raw?JSON.parse(raw):[];
    const same=list.filter(n=>n.startsWith(prefix));if(same.length===0)return"001";
    let max=0;for(const n of same){const sfx=n.slice(-3);const num=parseInt(sfx,10)||0;if(num>max)max=num;}
    return String(max+1).padStart(3,"0");
  }

  async function getNextSuffix(prefix){
    const api=await fetchNextSuffixFromAPI(prefix);
    return api||getNextSuffixFromLocal(prefix);
  }

  async function onGenerate(){
    const noAnggotaEl=el("nomorAnggota");
    if(!requiredFilled()){toast("Lengkapi formulir terlebih dahulu sebelum Generate.","error");markInvalidRequired();if(noAnggotaEl)noAnggotaEl.value="";return;}
    const nik=digitsOnly(el("nik")&&el("nik").value);
    if(!nik||nik.length<6){toast("NIK minimal 6 digit.","error");markInvalidRequired();return;}
    const prefix=buildPrefix();const suffix=await getNextSuffix(prefix);
    const nomor=prefix+suffix;if(noAnggotaEl)noAnggotaEl.value=nomor;
    toast("Nomor Anggota berhasil dibuat: "+nomor,"success");
  }

  async function onSimpan(){
    const noAnggotaEl=el("nomorAnggota");
    if(!noAnggotaEl||!noAnggotaEl.value){toast("Klik Generate dulu sebelum Simpan.","error");markInvalidRequired();return;}
    const form=el("formPendaftaran");
    const payload=Object.fromEntries(new FormData(form).entries());
    payload.nomorAnggota=noAnggotaEl.value;
    try{
      const res = window.apiFetch
        ? await window.apiFetch(`/myppi-api/anggota`, {
        method: "POST",
        headers: { "X-User-Id": window.CURRENT_USER_ID || "1" },
        body: JSON.stringify(payload),
      })
      : await fetch(`${API_BASE}/myppi-api/anggota`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": window.CURRENT_USER_ID || "1",
        },
        body: JSON.stringify(payload),
        credentials: "include",
      });

      if(!res.ok)throw new Error("HTTP "+res.status);
      toast("Data berhasil disimpan ke database.","success");
    }catch(e){
      console.warn("simpan error",e);
      const key="anggotaNumbers";const raw=localStorage.getItem(key);
      const list=raw?JSON.parse(raw):[];if(!list.includes(noAnggotaEl.value))list.push(noAnggotaEl.value);
      localStorage.setItem(key,JSON.stringify(list));
      toast("API tidak tersedia, data disimpan di browser.","info");
    }
  }

  async function onDelete(){
    const noAnggotaEl=el("nomorAnggota");
    if(!noAnggotaEl||!noAnggotaEl.value){toast("Tidak ada Nomor Anggota untuk dihapus.","error");return;}
    const nomor=noAnggotaEl.value;
    try{
      const res = window.apiFetch
        ? await window.apiFetch(`/myppi-api/anggota/${encodeURIComponent(nomor)}`, {
        method: "DELETE",
      })
      : await fetch(`${API_BASE}/myppi-api/anggota/${encodeURIComponent(nomor)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if(!res.ok)throw new Error("HTTP "+res.status);
      toast("Data berhasil dihapus dari database.","success");
    }catch(e){
      const key="anggotaNumbers";const raw=localStorage.getItem(key);
      const list=raw?JSON.parse(raw):[];const idx=list.indexOf(nomor);
      if(idx>=0)list.splice(idx,1);localStorage.setItem(key,JSON.stringify(list));
      toast("API tidak tersedia. Data lokal dihapus.","info");
    }
    noAnggotaEl.value="";
  }

  // Tombol klik (delegated)
  document.addEventListener("click",(e)=>{
    const gen=e.target.closest&&e.target.closest("#btnGenerate");
    const simpan=e.target.closest&&e.target.closest("#btnSimpan");
    const hapus=e.target.closest&&e.target.closest("#btnDelete");
    if(gen){e.preventDefault();onGenerate();}
    if(simpan){e.preventDefault();onSimpan();}
    if(hapus){e.preventDefault();onDelete();}
  });
})();
