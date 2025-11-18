import 'dotenv/config';
import { pool } from './src/db.js';

const test = async () => {
  try {
    const res = await pool.query('SELECT NOW()');
    console.log('Koneksi berhasil:', res.rows[0]);
  } catch (e) {
    console.error('Koneksi gagal:', e.message);
  } finally {
    await pool.end();
  }
};

test();
