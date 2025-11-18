// myppi-api/src/routes/auth.js
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

const router = express.Router();

// ======== Konfigurasi JWT ========

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('[AUTH] JWT_SECRET environment variable is not set');
  throw new Error('JWT_SECRET is not configured in .env');
}

// ======== Helper view user (dipakai /login dan /me) ========

function bentukAkunView(row) {
  if (!row) return null;

  const jabatan =
    row.role === 'superadmin'
      ? 'Superadmin'
      : row.role === 'admin'
      ? 'Admin'
      : 'Pengguna';

  return {
    id: row.id,
    username: row.username,
    role: row.role,
    // field yang dipakai UI di akun.js:
    name: row.username,         // sementara pakai username sebagai nama tampil
    jabatan,                    // label jabatan berdasarkan role
    email: row.email || '',

    // tambahan info (kalau mau dipakai nanti)
    isActive: row.isActive ?? row.is_active ?? true,
    createdAt: row.createdAt ?? row.created_at ?? null,
  };
}

function signAccessToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '15m' },
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role, type: 'refresh' },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

function setAuthCookies(res, accessToken, refreshToken, remember = false) {
  const isProd = process.env.NODE_ENV === 'production';
  const accessAge = 15 * 60 * 1000; // 15 menit
  const refreshAge = (remember ? 30 : 7) * 24 * 60 * 60 * 1000; // 7–30 hari

  res.cookie('token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: accessAge,
  });

  res.cookie('refresh', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: refreshAge,
  });
}

// ======== Middleware auth (dipakai route lain) ========

export function wajibLogin(req, res, next) {
  let token = null;

  if (req.cookies?.token) {
    token = req.cookies.token;
  } else {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) token = h.slice(7);
  }

  if (!token) {
    return res.status(401).json({ ok: false, message: 'unauthorized' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: 'token_invalid' });
  }
}

export function izinPeran(...peran) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!peran.includes(role)) {
      return res.status(403).json({ ok: false, message: 'akses_dilarang' });
    }
    return next();
  };
}

// ======== REGISTER (opsional) ========

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, role } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ ok: false, message: 'username_dan_password_wajib' });
    }

    const hash = await bcrypt.hash(password, 12);
    const q = `
      INSERT INTO public.users (username, email, password_hash, role, is_active, created_at)
      VALUES ($1, $2, $3, COALESCE($4,'user'), true, NOW())
      ON CONFLICT (username) DO NOTHING
      RETURNING id, username, email, role, is_active AS "isActive", created_at AS "createdAt"
    `;
    const { rows } = await pool.query(q, [username, email || null, hash, role]);
    if (!rows[0]) {
      return res.status(409).json({ ok: false, message: 'username_sudah_ada' });
    }

    return res.status(201).json({ ok: true, user: bentukAkunView(rows[0]) });
  } catch (e) {
    console.error(e);
    return res.status(400).json({ ok: false, message: 'register_gagal' });
  }
});

// ======== LOGIN / REFRESH / LOGOUT ========

router.post('/login', async (req, res) => {
  try {
    const { username, password, remember } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ ok: false, message: 'id_atau_password_wajib' });
    }

    const q = `
      SELECT id, username, email, role,
             is_active AS "isActive",
             password_hash,
             created_at AS "createdAt"
      FROM public.users
      WHERE username = $1
      LIMIT 1
    `;
    const { rows } = await pool.query(q, [username]);
    const user = rows[0];

    if (!user || !user.isActive) {
      return res.status(401).json({ ok: false, message: 'id_atau_password_salah' });
    }

    const cocok = await bcrypt.compare(password, user.password_hash);
    if (!cocok) {
      return res.status(401).json({ ok: false, message: 'id_atau_password_salah' });
    }

    const accessToken = signAccessToken(user);
const refreshToken = signRefreshToken(user);
setAuthCookies(res, accessToken, refreshToken, !!remember);

return res.json({
  ok: true,
  token: accessToken,        // <--- tambahan untuk FE lama
  user: bentukAkunView(user) // tetap kirim user
});
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, message: 'login_gagal' });
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.refresh;
    if (!token) {
      return res.status(401).json({ ok: false, message: 'no_refresh_token' });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.type !== 'refresh') {
      return res.status(401).json({ ok: false, message: 'refresh_invalid' });
    }

    const accessToken = jwt.sign(
      { id: payload.id, username: payload.username, role: payload.role },
      JWT_SECRET,
      { expiresIn: '15m' },
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(401).json({ ok: false, message: 'refresh_gagal' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.clearCookie('refresh');
  return res.json({ ok: true });
});

// ======== /api/me ========

router.get('/me', wajibLogin, async (req, res) => {
  try {
    const userId = req.user.id;
    const q = `
      SELECT
        id,
        username,
        email,
        role,
        is_active AS "isActive",
        created_at AS "createdAt"
      FROM public.users
      WHERE id = $1
      LIMIT 1
    `;
    const { rows } = await pool.query(q, [userId]);
    if (!rows[0]) {
      return res.status(404).json({ ok: false, message: 'pengguna_tidak_ditemukan' });
    }
    return res.json({ ok: true, user: bentukAkunView(rows[0]) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, message: 'kesalahan_server' });
  }
});

export default router;
