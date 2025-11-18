// myppi-api/src/routes/arsip.js
import express from 'express';
import { pool } from '../db.js';
import { wajibLogin } from './auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const router = express.Router();

// === Setup upload ===
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'arsip');

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/\s+/g, '_');
    cb(null, `${timestamp}_${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('FORMAT_BUKAN_PDF'));
    }
    cb(null, true);
  },
});

/**
 * Konfigurasi jenis surat:
 *  - code: untuk frontend
 *  - path: endpoint API
 *  - table: nama tabel di DB
 */
const CATEGORIES = [
  {
    code: 'keluar',
    path: '/surat-keluar',
    table: 'surat_keluar',
    label: 'Surat Keluar',
  },
  { code: 'memo', path: '/memo', table: 'memo', label: 'Memo' },
  {
    code: 'sk',
    path: '/surat-keputusan',
    table: 'surat_keputusan',
    label: 'Surat Keputusan',
  },
  {
    code: 'st',
    path: '/surat-tugas',
    table: 'surat_tugas',
    label: 'Surat Tugas',
  },
  {
    code: 'ba',
    path: '/berita-acara',
    table: 'berita_acara',
    label: 'Berita Acara',
  },
  {
    code: 'kerjasama',
    path: '/surat-kerjasama',
    table: 'surat_kerjasama',
    label: 'Surat Kerjasama',
  },
  {
    code: 'masuk',
    path: '/surat-masuk',
    table: 'surat_masuk',
    label: 'Surat Masuk',
  },
];

function registerCategoryRoutes(cat) {
  const { path: apiPath, table } = cat;

  // GET daftar
  router.get(apiPath, wajibLogin, async (_req, res) => {
    try {
      const q = `
        SELECT
          id,
          nomor_surat   AS "nomorSurat",
          perihal,
          tanggal_surat AS "tanggalSurat",
          kepada_yth    AS "kepadaYth",
          file_path     AS "filePath",
          created_at    AS "createdAt"
        FROM public.${table}
        ORDER BY tanggal_surat DESC, id DESC
      `;
      const r = await pool.query(q);
      res.json({ ok: true, data: r.rows });
    } catch (err) {
      console.error(`GET ${apiPath} error:`, err);
      res.status(500).json({ ok: false, message: 'server_error' });
    }
  });

  // POST tambah
  router.post(apiPath, wajibLogin, (req, res) => {
    upload.single('file')(req, res, async (err) => {
      if (err) {
        console.error(`Upload error ${apiPath}:`, err);
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            ok: false,
            message: 'Ukuran file maksimal 2 MB.',
          });
        }
        if (err.message === 'FORMAT_BUKAN_PDF') {
          return res.status(400).json({
            ok: false,
            message: 'Format file harus PDF.',
          });
        }
        return res.status(400).json({
          ok: false,
          message: 'Upload file gagal.',
        });
      }

      try {
        const { nomorSurat, perihal, tanggalSurat, kepadaYth } = req.body || {};
        const file = req.file;

        if (!nomorSurat || !perihal || !tanggalSurat || !kepadaYth) {
          return res.status(400).json({
            ok: false,
            message: 'Semua field wajib diisi.',
          });
        }

        if (!file) {
          return res.status(400).json({
            ok: false,
            message: 'File surat (PDF) wajib diunggah.',
          });
        }

        // simpan dalam format URL
        const relativePath = ['uploads', 'arsip', file.filename].join('/');

        const q = `
          INSERT INTO public.${table}
            (nomor_surat, perihal, tanggal_surat, kepada_yth, file_path, created_at, updated_at)
          VALUES
            ($1, $2, $3::date, $4, $5, NOW(), NOW())
          RETURNING
            id,
            nomor_surat   AS "nomorSurat",
            perihal,
            tanggal_surat AS "tanggalSurat",
            kepada_yth    AS "kepadaYth",
            file_path     AS "filePath",
            created_at    AS "createdAt"
        `;
        const { rows } = await pool.query(q, [
          nomorSurat,
          perihal,
          tanggalSurat,
          kepadaYth,
          relativePath,
        ]);

        return res.status(201).json({ ok: true, data: rows[0] });
      } catch (e) {
        console.error(`POST ${apiPath} error:`, e);
        res.status(500).json({ ok: false, message: 'server_error' });
      }
    });
  });
}

// Daftarkan semua kategori
CATEGORIES.forEach(registerCategoryRoutes);

export default router;
