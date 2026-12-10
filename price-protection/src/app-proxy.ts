import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const maxAgeSeconds = 300;

function deny(res: Response) {
  res.status(401).json({ error: 'unauthorized' });
}

export function verifyAppProxy(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.SHOPIFY_CLIENT_SECRET;
  const { signature, ...params } = req.query as Record<string, string | string[]>;

  if (!secret || typeof signature !== 'string') return deny(res);

  const message = Object.keys(params)
    .sort()
    .map((key) => `${key}=${[params[key]].flat().join(',')}`)
    .join('');
  const expected = createHmac('sha256', secret).update(message).digest('hex');
  const signed =
    signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  const age = Math.abs(Date.now() / 1000 - Number(params.timestamp));

  if (!signed || !(age < maxAgeSeconds)) return deny(res);

  res.set('Cache-Control', 'no-store');
  res.locals.customerId = params.logged_in_customer_id || null;
  next();
}
