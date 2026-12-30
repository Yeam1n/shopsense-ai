import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { initDatabase, closeDatabase } from './src/db.js';
import authRoutes from './src/routes/auth.js';
import catalogRoutes from './src/routes/catalog.js';
import customerRoutes from './src/routes/customer.js';
import sellerRoutes from './src/routes/seller.js';
import adminRoutes from './src/routes/admin.js';
import aiRoutes from './src/routes/ai.js';
import supportRoutes from './src/routes/support.js';
import commerceRoutes from './src/routes/commerce.js';
import squadRoutes from './src/routes/squads.js';

const app = express();
const uploadsDir = path.resolve('uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(uploadsDir));

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'ShopSense API', time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', customerRoutes);
app.use('/api/seller', sellerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/squads', squadRoutes);
app.use('/api', commerceRoutes);

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  const status = error.status || 500;
  res.status(status).json({
    message: status === 500 ? 'Something went wrong on the server.' : error.message,
    ...(process.env.NODE_ENV !== 'production' ? { detail: error.message } : {})
  });
});

const port = Number(process.env.PORT || 3000);
let server;
initDatabase().then(() => {
  server = app.listen(port, () => console.log(`ShopSense API listening at http://localhost:${port}`));
}).catch(error => {
  console.error('Could not initialise MySQL. Make sure XAMPP MySQL is running and apps/api/.env is correct.');
  console.error(error.message);
  process.exit(1);
});

async function shutdown() {
  if (server) server.close();
  await closeDatabase().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);