// myppi-api/src/server.js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import anggotaRoutes from './routes/anggota.js';
import usersRoutes from './routes/users.js';
import arsipRouter from './routes/arsip.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Kalau di belakang reverse proxy (Nginx, Cloudflare, dsb)
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// Body parser
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Cookie parser
app.use(cookieParser());

// Serve file upload (PDF, dsb) - HARUS sebelum 404 handler
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// CORS: ambil dari env (boleh beberapa, pisah koma)
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // izinkan tools non-browser (no origin)
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }),
);

// Rate limit dasar untuk semua route (200 req / 15 menit / IP)
const baseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(baseLimiter);

// Health check
app.get('/healthz', (_req, res) => res.json({ ok: true }));

// Routes API
app.use('/api', authRoutes); // login, me, refresh, logout
app.use('/myppi-api', anggotaRoutes);
app.use('/myppi-api', usersRoutes);
app.use('/myppi-api', arsipRouter);

// 404 fallback (untuk semua route yang tidak dikenali)
app.use((req, res) => {
  res.status(404).json({ ok: false, message: 'not_found' });
});

// Error handler (jangan bocorkan stack di production)
app.use((err, _req, res, _next) => {
  console.error('Unhandled Error:', err);
  const msg = process.env.NODE_ENV === 'production' ? 'server_error' : err.message;
  res.status(500).json({ ok: false, message: msg });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
