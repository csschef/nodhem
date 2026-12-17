import express, { type NextFunction, type Request, type Response } from 'express';
import { verifyAppProxy } from './app-proxy.js';
import { databaseIsUp } from './db.js';
import { createReview } from './reviews.js';

const app = express();

app.use(express.json());

app.get('/api/health', async (_req, res) => {
  const database = await databaseIsUp();
  res.status(database ? 200 : 503).json({ status: database ? 'ok' : 'error', database });
});

app.post('/api/proxy/reviews', verifyAppProxy, createReview);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

export default app;
