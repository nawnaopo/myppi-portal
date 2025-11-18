// myppi-api/src/routes/anggota.js
// Router Anggota (ESM)
// Pastikan di server.js:  app.use("/myppi-api", anggotaRoutes)

import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

/* =========================================================
 * UTIL
 * ========================================================= */
const isDigits = (s) => typeof s === 'string' && /^[0-9]+$/.test(s);

/** Ambil next suffix untuk prefix tertentu (1..999) */
async function getNextSuffix(prefix) {
  const q = `SELECT COALESCE(MAX(suffix),0)::int AS max_suf FROM public.anggota WHERE prefix = $1`;
  const r = await pool.query(q, [prefix]);
  const next = (r.rows[0]?.max_suf ?? 0) + 1;
  if (next < 1 || next > 999) throw new Error('suffix_range_exceeded');
  return next;
}

/** Normalisasi nilai status (string/number -> number/null) */
function toStatus(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* =========================================================
 * LIST (KTA)
 * GET /myppi-api/anggota?search=&provinsi=&page=1&limit=25
 * ========================================================= */
router.get('/anggota', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page ?? '1', 10), 1);
    const limitRaw = Math.max(parseInt(req.query.limit ?? '25', 10), 1);
    const pageSize = Math.min(limitRaw, 100);
    const search = String(req.query.search ?? '')
      .trim()
      .toLowerCase();
    const provinsi = String(req.query.provinsi ?? '').trim();

    const where = [];
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      where.push(`LOWER(nama) LIKE $${values.length}`);
    }
    if (provinsi) {
      values.push(provinsi);
      where.push(`provinsi = $${values.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (page - 1) * pageSize;

    const totalSql = `SELECT COUNT(*)::int AS total FROM public.anggota ${whereSql}`;
    const totalRes = await pool.query(totalSql, values);
    const total = totalRes.rows[0]?.total ?? 0;

    values.push(pageSize);
    values.push(offset);
    const dataSql = `
      SELECT
        nomor         AS "nomorAnggota",
        nama,
        provinsi,
        jk,
        status_kepeg  AS "statusKepegawaian",
        status_org    AS "statusOrganisasi"
      FROM public.anggota
      ${whereSql}
      ORDER BY created_at DESC, nomor DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}
    `;
    const { rows } = await pool.query(dataSql, values);

    return res.json({
      ok: true,
      data: rows,
      total,
      page,
      pageSize,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    });
  } catch (err) {
    console.error('GET /myppi-api/anggota error:', err);
    return res
      .status(500)
      .json({ ok: false, message: 'server_error', detail: String(err.message || err) });
  }
});

/* =========================================================
 * PROVINSI (dropdown)
 * GET /myppi-api/anggota/provinsi
 * ========================================================= */
// === REPLACE: handler GET /anggota ===
router.get('/anggota', async (req, res) => {
  try {
    // pagination
    const page = Math.max(parseInt(req.query.page ?? '1', 10), 1);
    const limitRaw = Math.max(parseInt(req.query.limit ?? '25', 10), 1);
    const pageSize = Math.min(limitRaw, 100);

    // query dari FE
    const search = String(req.query.search ?? '')
      .trim()
      .toLowerCase(); // cari nama
    const provinsi = String(req.query.provinsi ?? '').trim(); // filter provinsi
    const jk = String(req.query.jk ?? '').trim(); // filter JK: "L" / "P"
    const statusOrg = req.query.status_org != null ? String(req.query.status_org).trim() : ''; // angka/string
    const statusKepeg = req.query.status_kepeg != null ? String(req.query.status_kepeg).trim() : ''; // angka/string

    // build WHERE dinamis
    const where = [];
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      where.push(`LOWER(nama) LIKE $${values.length}`);
    }
    if (provinsi) {
      values.push(provinsi);
      where.push(`provinsi = $${values.length}`);
    }
    if (jk) {
      values.push(jk);
      where.push(`jk = $${values.length}`);
    }
    if (statusOrg) {
      values.push(Number(statusOrg));
      where.push(`status_org = $${values.length}`);
    }
    if (statusKepeg) {
      values.push(Number(statusKepeg));
      where.push(`status_kepeg = $${values.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (page - 1) * pageSize;

    // total baris
    const totalSql = `SELECT COUNT(*)::int AS total FROM public.anggota ${whereSql}`;
    const totalRes = await pool.query(totalSql, values);
    const total = totalRes.rows[0]?.total ?? 0;

    // data halaman
    values.push(pageSize);
    values.push(offset);
    const dataSql = `
      SELECT
        nomor         AS "nomorAnggota",
        nama,
        provinsi,
        jk,
        status_kepeg  AS "statusKepegawaian",
        status_org    AS "statusOrganisasi"
      FROM public.anggota
      ${whereSql}
      ORDER BY created_at DESC, nomor DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}
    `;
    const { rows } = await pool.query(dataSql, values);

    return res.json({
      ok: true,
      data: rows,
      total,
      page,
      pageSize,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    });
  } catch (err) {
    console.error('GET /myppi-api/anggota error:', err);
    return res
      .status(500)
      .json({ ok: false, message: 'server_error', detail: String(err.message || err) });
  }
});

/* =========================================================
 * NEXT SUFFIX
 * GET /myppi-api/next-suffix?prefix=XXXXXXXX
 * ========================================================= */
router.get('/next-suffix', async (req, res) => {
  try {
    const prefix = String(req.query.prefix ?? '').trim();
    if (!prefix || prefix.length !== 8 || !isDigits(prefix)) {
      return res.status(400).json({ ok: false, message: 'invalid_prefix' });
    }
    const next = await getNextSuffix(prefix);
    return res.json({ ok: true, prefix, nextSuffix: next });
  } catch (err) {
    console.error('GET /next-suffix error:', err);
    return res
      .status(500)
      .json({ ok: false, message: 'server_error', detail: String(err.message || err) });
  }
});

/* =========================================================
 * CREATE
 * POST /myppi-api/anggota
 * Body bisa:
 *  A) { nomor }   -> dipecah jadi prefix(8)+suffix(3)
 *  B) { prefix, suffix }
 *  C) { nik, statusKepegawaian, statusOrganisasi } -> prefix = nik[0..5] + kepeg(1) + org(1), suffix = next
 * Field form lainnya ikut DDL (wajib NOT NULL).
 * ========================================================= */
router.post('/anggota', async (req, res) => {
  try {
    const b = req.body || {};

    // --- Ambil/pecah prefix & suffix ---
    let prefix = String(b.prefix ?? '').trim();
    let suffix = b.suffix != null ? Number(b.suffix) : null;

    const nomorFromBody = String(b.nomor ?? b.nomorAnggota ?? '').trim();
    const statusKepegawaian = toStatus(
      b.statusKepegawaian ?? b.status_kepeg ?? b.statusKepeg ?? null,
    );
    const statusOrganisasi = toStatus(b.statusOrganisasi ?? b.status_org ?? b.organisasi ?? null);

    // Jika user mengirim "nomor" → pecah jadi prefix(8) + suffix(3)
    if (!prefix && nomorFromBody) {
      if (!isDigits(nomorFromBody) || nomorFromBody.length < 11) {
        return res.status(400).json({ ok: false, message: 'invalid_nomor_format' });
      }
      prefix = nomorFromBody.slice(0, 8);
      suffix = Number(nomorFromBody.slice(-3));
    }

    // Jika belum ada prefix/suffix, tapi ada NIK + status → bangun prefix dari NIK
    const nik = String(b.nik ?? b.NIK ?? '').trim();
    if (
      (!prefix || suffix == null) &&
      nik &&
      statusKepegawaian != null &&
      statusOrganisasi != null
    ) {
      if (!isDigits(nik) || nik.length < 6) {
        return res.status(400).json({ ok: false, message: 'invalid_nik_for_prefix' });
      }
      prefix = nik.slice(0, 6) + String(statusKepegawaian)[0] + String(statusOrganisasi)[0];
      // cari suffix otomatis
      suffix = await getNextSuffix(prefix);
    }

    // Validasi prefix/suffix final
    if (!prefix || prefix.length !== 8 || !isDigits(prefix)) {
      return res.status(400).json({ ok: false, message: 'invalid_prefix' });
    }
    if (!(Number.isInteger(suffix) && suffix >= 1 && suffix <= 999)) {
      return res.status(400).json({ ok: false, message: 'invalid_suffix' });
    }

    // --- Ambil field wajib lain sesuai DDL ---
    const nama = b.nama ?? b.name;
    const provinsi = b.provinsi ?? b.province;
    const kabkota = b.kabkota ?? b.kabupatenKota ?? b.kabupaten ?? b.kota;
    const kecamatan = b.kecamatan;
    const desa = b.desa ?? b.kelurahan;
    const jk = b.jk ?? b.gender ?? b.jenis_kelamin; // "L" / "P"
    const tgl_lahir = b.tglLahir ?? b.tgl_lahir ?? b.tanggal_lahir; // "YYYY-MM-DD"
    const alamat = b.alamat ?? b.address;
    const instansi = b.instansi ?? b.lembaga;
    const telp = b.telp ?? b.telepon ?? b.hp;
    const anggota_koperasi = !!(b.anggota_koperasi ?? b.anggotaKoperasi ?? false);
    const created_by_user_id = b.userId ?? b.created_by_user_id ?? null;

    // Minimal validation biar errornya jelas di FE kalau ada field kosong
    const required = {
      nama,
      nik,
      provinsi,
      kabkota,
      kecamatan,
      desa,
      jk,
      tgl_lahir,
      alamat,
      instansi,
      telp,
    };
    for (const [k, v] of Object.entries(required)) {
      if (v == null || String(v).trim() === '') {
        return res.status(400).json({ ok: false, message: `field_${k}_required` });
      }
    }
    if (statusKepegawaian == null || statusOrganisasi == null) {
      return res.status(400).json({ ok: false, message: 'status_required' });
    }

    // INSERT: nomor tidak di-INSERT karena kolom generated
    const q = `
      INSERT INTO public.anggota (
        prefix, suffix, nama, nik, provinsi, kabkota, kecamatan, desa, jk, tgl_lahir,
        alamat, instansi, status_kepeg, status_org, telp, anggota_koperasi,
        created_by_user_id, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16,
        $17, NOW()
      )
      RETURNING
        nomor         AS "nomorAnggota",
        nama,
        provinsi,
        jk,
        status_kepeg  AS "statusKepegawaian",
        status_org    AS "statusOrganisasi"
    `;
    const vals = [
      prefix,
      suffix,
      nama,
      nik,
      provinsi,
      kabkota,
      kecamatan,
      desa,
      jk,
      tgl_lahir,
      alamat,
      instansi,
      statusKepegawaian,
      statusOrganisasi,
      telp,
      anggota_koperasi,
      created_by_user_id,
    ];

    const r = await pool.query(q, vals);
    return res.status(201).json({ ok: true, data: r.rows[0] });
  } catch (err) {
    console.error('POST /myppi-api/anggota error:', err);
    return res
      .status(500)
      .json({ ok: false, message: 'server_error', detail: String(err.message || err) });
  }
});

/* =========================================================
 * DELETE
 * ========================================================= */
router.delete('/anggota/:nomor', async (req, res) => {
  try {
    const nomor = req.params.nomor;
    if (!nomor) return res.status(400).json({ ok: false, message: 'nomor_required' });
    await pool.query(`DELETE FROM public.anggota WHERE nomor = $1`, [nomor]);
    return res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /anggota/:nomor error:', err);
    return res.status(500).json({ ok: false, message: 'server_error' });
  }
});

export default router;
