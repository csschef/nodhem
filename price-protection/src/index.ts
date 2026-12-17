import express, { type NextFunction, type Request, type Response } from 'express';
import { verifyAppProxy } from './app-proxy.js';
import { applyBatch } from './apply.js';
import { login, logout, requireAdmin, session } from './auth.js';
import { previewBatch } from './batch.js';
import { databaseIsUp } from './db.js';
import { countPendingEmails, sendPendingEmails } from './email.js';
import { readLog } from './log.js';
import { listProducts } from './products.js';
import { createReview } from './reviews.js';
import { handleRefund, verifyWebhook } from './webhooks.js';

const app = express();

app.set('trust proxy', 1);

app.post('/api/webhooks/refunds', express.raw({ type: 'application/json' }), verifyWebhook, handleRefund);

app.use(express.json());

app.get('/api/health', async (_req, res) => {
  const database = await databaseIsUp();
  res.status(database ? 200 : 503).json({ status: database ? 'ok' : 'error', database });
});

app.post('/api/login', login);
app.post('/api/logout', logout);
app.get('/api/session', session);

app.use('/api/admin', requireAdmin);

app.get('/api/admin/log', async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  res.json({ entries: await readLog(limit), pendingEmails: await countPendingEmails() });
});

app.post('/api/admin/emails/send-pending', async (_req, res) => {
  res.json(await sendPendingEmails());
});

app.get('/api/admin/products', listProducts);
app.post('/api/admin/batches/preview', previewBatch);
app.post('/api/admin/batches', applyBatch);

app.post('/api/proxy/reviews', verifyAppProxy, createReview);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

export default app;
