// myppi-api/src/db.js
import pkg from 'pg';
const { Pool } = pkg;

const hasUrl = !!process.env.DATABASE_URL;

export const pool = hasUrl
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: false, // sesuaikan kalau DB hosted
    })
  : new Pool({
      host: process.env.PGHOST || 'localhost',
      user: process.env.PGUSER || 'myppi_user',
      password: process.env.PGPASSWORD || '',
      database: process.env.PGDATABASE || 'myppi',
      port: Number(process.env.PGPORT || 5432),
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
