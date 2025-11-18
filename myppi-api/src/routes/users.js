// myppi-api/src/routes/users.js
import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { wajibLogin, izinPeran } from './auth.js';

const router = express.Router();

/**
 * GET /myppi-api/users
 * Hanya SUPERADMIN: daftar semua user
 */
router.get('/users', wajibLogin, izinPeran('superadmin'), async (_req, res) => {
  try {
    const q = `
      SELECT id,
             username,
             email,
             role,
             is_active AS "isActive",
             created_at AS "createdAt"
      FROM public.users
      ORDER BY id ASC
    `;
    const r = await pool.query(q);
    res.json({ ok: true, data: r.rows });
  } catch (err) {
    console.error('GET /users error:', err);
    res.status(500).json({ ok: false, message: 'server_error' });
  }
});

/**
 * POST /myppi-api/users
 * Hanya SUPERADMIN: tambah akun baru
 * Body: { username, email, password, role }
 */
router.post('/users', wajibLogin, izinPeran('superadmin'), async (req, res) => {
  try {
    const { username, email, password, role } = req.body || {};
    const allowed = new Set(['user', 'admin', 'superadmin']);

    if (!username || !password) {
      return res.status(400).json({ ok: false, message: 'username_dan_password_wajib' });
    }

    const finalRole = allowed.has(role) ? role : 'user';
    const hash = await bcrypt.hash(password, 12);

    const q = `
      INSERT INTO public.users (username, email, password_hash, role, is_active, created_at)
      VALUES ($1, $2, $3, $4, true, NOW())
      RETURNING id,
                username,
                email,
                role,
                is_active AS "isActive",
                created_at AS "createdAt"
    `;
    const { rows } = await pool.query(q, [username, email || null, hash, finalRole]);
    const user = rows[0];
    return res.status(201).json({ ok: true, data: user });
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, message: 'username_sudah_ada' });
    }
    console.error('POST /users error:', err);
    res.status(500).json({ ok: false, message: 'server_error' });
  }
});

/**
 * PATCH /myppi-api/users/:id
 * Hanya SUPERADMIN: edit akun (username, email, role, status, password)
 * Body (opsional): { username?, email?, role?, isActive?, password? }
 */
router.patch('/users/:id', wajibLogin, izinPeran('superadmin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ ok: false, message: 'invalid_id' });

    const { username, email, role, isActive, password } = req.body || {};
    const allowedRoles = new Set(['user', 'admin', 'superadmin']);

    const fields = [];
    const values = [];
    let idx = 1;

    if (username) {
      fields.push(`username = $${idx++}`);
      values.push(username);
    }

    if (email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(email || null);
    }

    if (role && allowedRoles.has(role)) {
      fields.push(`role = $${idx++}`);
      values.push(role);
    }

    if (typeof isActive === 'boolean') {
      fields.push(`is_active = $${idx++}`);
      values.push(isActive);
    }

    if (password) {
      const hash = await bcrypt.hash(password, 12);
      fields.push(`password_hash = $${idx++}`);
      values.push(hash);
    }

    if (!fields.length) {
      return res.status(400).json({ ok: false, message: 'tidak_ada_yang_diubah' });
    }

    values.push(id);
    const q = `
      UPDATE public.users
      SET ${fields.join(', ')}
      WHERE id = $${idx}
      RETURNING id,
                username,
                email,
                role,
                is_active AS "isActive",
                created_at AS "createdAt"
    `;
    const r = await pool.query(q, values);
    if (!r.rowCount) {
      return res.status(404).json({ ok: false, message: 'user_not_found' });
    }

    return res.json({ ok: true, data: r.rows[0] });
  } catch (err) {
    console.error('PATCH /users/:id error:', err);
    res.status(500).json({ ok: false, message: 'server_error' });
  }
});

/**
 * DELETE /myppi-api/users/:id
 * Hanya SUPERADMIN: hapus akun
 */
router.delete('/users/:id', wajibLogin, izinPeran('superadmin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ ok: false, message: 'invalid_id' });

    // Safety: jangan izinkan hapus akun sendiri
    if (req.user && Number(req.user.id) === id) {
      return res.status(400).json({ ok: false, message: 'tidak_boleh_hapus_akun_sendiri' });
    }

    const r = await pool.query(`DELETE FROM public.users WHERE id = $1 RETURNING id`, [id]);
    if (!r.rowCount) return res.status(404).json({ ok: false, message: 'user_not_found' });

    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /users/:id error:', err);
    res.status(500).json({ ok: false, message: 'server_error' });
  }
});

export default router;
