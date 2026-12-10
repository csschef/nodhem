import express, { type NextFunction, type Request, type Response } from 'express';
import { verifyAppProxy } from './app-proxy.js';
import { createReview } from './reviews.js';

const app = express();

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/proxy/reviews', verifyAppProxy, createReview);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

export default app;
