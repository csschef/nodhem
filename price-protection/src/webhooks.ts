import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { minimumCodeAmount } from './batch.js';
import { pool } from './db.js';
import { writeLog } from './log.js';
import { shopifyGraphql } from './shopify.js';

const shopDomain = 'nodhem.myshopify.com';

type UserError = { field?: string[] | null; message: string };

type ActiveProtection = {
  id: string;
  orderName: string;
  lineItemId: string;
  quantity: number;
  amount: string;
  discountId: string | null;
};

type OrderLines = {
  order: {
    cancelledAt: string | null;
    lineItems: { nodes: { id: string; title: string; currentQuantity: number }[] };
  } | null;
};

const money = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 2 });

export function verifyWebhook(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.SHOPIFY_CLIENT_SECRET;
  const header = req.get('X-Shopify-Hmac-Sha256') ?? '';

  if (!secret || !Buffer.isBuffer(req.body) || req.get('X-Shopify-Shop-Domain') !== shopDomain) {
    res.sendStatus(401);
    return;
  }

  const expected = createHmac('sha256', secret).update(req.body).digest();
  const given = Buffer.from(header, 'base64');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    res.sendStatus(401);
    return;
  }
  next();
}

async function fetchOrderLines(orderId: string) {
  const { order } = await shopifyGraphql<OrderLines>(
    `query ($id: ID!) {
      order(id: $id) {
        cancelledAt
        lineItems(first: 100) { nodes { id title currentQuantity } }
      }
    }`,
    { id: orderId },
  );
  return order;
}

async function deactivateDiscount(id: string) {
  const { discountCodeDeactivate: result } = await shopifyGraphql<{
    discountCodeDeactivate: { userErrors: UserError[] };
  }>(
    `mutation ($id: ID!) {
      discountCodeDeactivate(id: $id) { userErrors { field message } }
    }`,
    { id },
  );
  if (result.userErrors.length) throw new Error(result.userErrors.map((error) => error.message).join(' '));
}

async function reduceDiscount(id: string, amount: number) {
  const { discountCodeBasicUpdate: result } = await shopifyGraphql<{
    discountCodeBasicUpdate: { userErrors: UserError[] };
  }>(
    `mutation ($id: ID!, $discount: DiscountCodeBasicInput!) {
      discountCodeBasicUpdate(id: $id, basicCodeDiscount: $discount) { userErrors { field message } }
    }`,
    {
      id,
      discount: {
        customerGets: {
          value: { discountAmount: { amount: amount.toFixed(2), appliesOnEachItem: false } },
          items: { all: true },
        },
      },
    },
  );
  if (result.userErrors.length) throw new Error(result.userErrors.map((error) => error.message).join(' '));
}

export async function handleRefund(req: Request, res: Response) {
  const payload = JSON.parse((req.body as Buffer).toString('utf8')) as { order_id?: number };
  if (!payload.order_id) {
    res.sendStatus(200);
    return;
  }

  const orderId = `gid://shopify/Order/${payload.order_id}`;
  const { rows: protections } = await pool.query<ActiveProtection>(
    `select id, order_name as "orderName", line_item_id as "lineItemId", quantity, amount, discount_id as "discountId"
     from protections
     where order_id = $1 and status = 'active'
     order by id`,
    [orderId],
  );
  if (protections.length === 0) {
    res.sendStatus(200);
    return;
  }

  const order = await fetchOrderLines(orderId);
  const lines = new Map(order?.lineItems.nodes.map((line) => [line.id, line]));
  let changed = 0;

  for (const protection of protections) {
    const line = lines.get(protection.lineItemId);
    const kept = order?.cancelledAt || !line ? 0 : Math.min(line.currentQuantity, protection.quantity);
    if (kept >= protection.quantity) continue;

    const amount = Number(protection.amount);
    const newAmount = Math.floor((amount * kept * 100) / protection.quantity) / 100;
    const returned = protection.quantity - kept;
    const label = `order ${protection.orderName}, ${line?.title ?? 'okänd produkt'}`;
    const cause = order?.cancelledAt ? 'ordern avbröts' : 'varan returnerades';
    const links = { protectionId: Number(protection.id) };

    try {
      if (newAmount < minimumCodeAmount) {
        if (protection.discountId) await deactivateDiscount(protection.discountId);
        await pool.query(`update protections set status = 'disabled', updated_at = now() where id = $1`, [protection.id]);
        await writeLog('code_disabled', `Rabattkoden för ${label} stängdes av eftersom ${cause}.`, {
          ...links,
          data: { returned, oldAmount: amount },
        });
      } else {
        if (protection.discountId) await reduceDiscount(protection.discountId, newAmount);
        await pool.query('update protections set quantity = $1, amount = $2, updated_at = now() where id = $3', [
          kept,
          newAmount,
          protection.id,
        ]);
        await writeLog(
          'code_reduced',
          `Rabattkoden för ${label} sänktes från ${money.format(amount)} till ${money.format(newAmount)} eftersom ${returned} st returnerades.`,
          { ...links, data: { returned, kept, oldAmount: amount, newAmount } },
        );
      }
      changed++;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      await writeLog('refund_failed', `Returen kunde inte hanteras för ${label}: ${reason}`, links);
      throw err;
    }
  }

  if (changed === 0) {
    await writeLog('refund_checked', `Återbetalning på order ${protections[0].orderName} ändrade inga rabattkoder.`, {
      data: { orderId },
    });
  }
  res.sendStatus(200);
}
