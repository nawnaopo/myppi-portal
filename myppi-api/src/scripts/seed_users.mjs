// node myppi-portal/myppi-api/src/scripts/seed_users.mjs
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';

async function upsertUser({ username, rawPassword, role }) {
  const password_hash = await bcrypt.hash(rawPassword, 12);
  const email = 'danawanopo19@gmail.com'; // sementara sesuai instruksi
  const is_active = true;

  // upsert by username
  const sql = `
    INSERT INTO public.users (username, email, password_hash, role, is_active, created_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (username)
    DO UPDATE SET email=EXCLUDED.email,
                  password_hash=EXCLUDED.password_hash,
                  role=EXCLUDED.role,
                  is_active=EXCLUDED.is_active
    RETURNING id, username, role;
  `;
  const { rows } = await pool.query(sql, [username, email, password_hash, role, is_active]);
  console.log('Upserted:', rows[0]);
}

async function main() {
  await upsertUser({ username: 'dana', rawPassword: 'danac33', role: 'admin' });
  await upsertUser({ username: 'user', rawPassword: 'user123', role: 'user' });
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
