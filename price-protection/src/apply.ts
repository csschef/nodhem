import { randomInt } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Adjustment, PlannedChange } from '../shared/pricing.js';
import { codeValidDays, parseBatchRequest, planBatch, summarize, type PlannedProtection } from './batch.js';
import { pool } from './db.js';
import { sendPendingEmails, type EmailResult } from './email.js';
import { writeLog } from './log.js';
import { shopifyGraphql } from './shopify.js';

const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const day = 24 * 60 * 60 * 1000;

type UserError = { field?: string[] | null; message: string };

const money = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Europe/Stockholm' });

function describe({ type, direction, value }: Adjustment) {
  if (type === 'fixed') return `nytt pris ${money.format(value)}`;
  const amount = type === 'percent' ? `${value} %` : money.format(value);
  return `${direction === 'decrease' ? 'sänkning' : 'höjning'} med ${amount}`;
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function createCode() {
  const chars = Array.from({ length: 10 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');
  return `PRIS-${chars.slice(0, 5)}-${chars.slice(5)}`;
}

function toMoney(value: number | null) {
  return value === null ? null : value.toFixed(2);
}

async function updatePrices(productId: string, changes: PlannedChange[]) {
  const { productVariantsBulkUpdate: result } = await shopifyGraphql<{
    productVariantsBulkUpdate: { userErrors: UserError[] };
  }>(
    `mutation ($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $productId, variants: $variants) {
        userErrors { field message }
      }
    }`,
    {
      productId,
      variants: changes.map((change) => ({
        id: change.variantId,
        price: toMoney(change.newPrice),
        ...(change.newCompareAt !== change.oldCompareAt && { compareAtPrice: toMoney(change.newCompareAt) }),
      })),
    },
  );
  return result.userErrors;
}

async function createDiscount(protection: PlannedProtection, code: string) {
  const startsAt = protection.validFrom;
  const endsAt = new Date(Date.parse(startsAt) + codeValidDays * day).toISOString();

  const { discountCodeBasicCreate: result } = await shopifyGraphql<{
    discountCodeBasicCreate: { codeDiscountNode: { id: string } | null; userErrors: UserError[] };
  }>(
    `mutation ($discount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $discount) {
        codeDiscountNode { id }
        userErrors { field message }
      }
    }`,
    {
      discount: {
        title: `Prisskydd ${protection.orderName}`,
        code,
        startsAt,
        endsAt,
        context: { customers: { add: [protection.customerId] } },
        customerGets: {
          value: { discountAmount: { amount: protection.amount.toFixed(2), appliesOnEachItem: false } },
          items: { all: true },
        },
        usageLimit: 1,
        appliesOncePerCustomer: true,
        combinesWith: { orderDiscounts: true, productDiscounts: true, shippingDiscounts: true },
      },
    },
  );

  if (!result.codeDiscountNode) throw new Error(result.userErrors.map((error) => error.message).join(' '));
  return { id: result.codeDiscountNode.id, endsAt };
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

export async function applyBatch(req: Request, res: Response) {
  const request = parseBatchRequest(req.body);
  if (!request) {
    res.status(400).json({ error: 'invalid_request' });
    return;
  }

  const plan = await planBatch(request);
  if ('error' in plan) {
    res.status(409).json({ error: plan.error });
    return;
  }

  const { adjustment } = request;
  const { rows } = await pool.query<{ id: string }>(
    `insert into batches (adjustment_type, adjustment_value, direction, set_compare_at, product_count)
     values ($1, $2, $3, $4, $5) returning id`,
    [adjustment.type, adjustment.value, adjustment.direction, adjustment.setCompareAt, request.productIds.length],
  );
  const batchId = Number(rows[0].id);
  const products = count(request.productIds.length, 'produkt', 'produkter');
  await writeLog('batch_started', `Prisändring startad: ${describe(adjustment)} på ${products}.`, {
    batchId,
    data: { adjustment, productIds: request.productIds },
  });

  const byProduct = new Map<string, PlannedChange[]>();
  for (const change of plan.changes) {
    byProduct.set(change.productId, [...(byProduct.get(change.productId) ?? []), change]);
  }

  const priceChangeIds = new Map<string, number>();
  const doneChanges: PlannedChange[] = [];
  const failures: string[] = [];

  for (const [productId, changes] of byProduct) {
    const title = changes[0].title;
    try {
      const errors = await updatePrices(productId, changes);
      if (errors.length) throw new Error(errors.map((error) => error.message).join(' '));
    } catch (err) {
      failures.push(`Priset kunde inte ändras för ${title}.`);
      await writeLog('price_change_failed', `Priset kunde inte ändras för ${title}: ${errorMessage(err)}`, {
        batchId,
        data: { productId },
      });
      continue;
    }

    for (const change of changes) {
      const { rows: inserted } = await pool.query<{ id: string }>(
        `insert into price_changes (batch_id, product_id, variant_id, old_price, new_price, old_compare_at, new_compare_at)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [batchId, productId, change.variantId, change.oldPrice, change.newPrice, change.oldCompareAt, change.newCompareAt],
      );
      priceChangeIds.set(change.variantId, Number(inserted[0].id));
      doneChanges.push(change);
      await writeLog('price_changed', `${change.title}: ${money.format(change.oldPrice)} till ${money.format(change.newPrice)}.`, {
        batchId,
        data: { variantId: change.variantId, oldCompareAt: change.oldCompareAt, newCompareAt: change.newCompareAt },
      });
    }
  }

  const created: PlannedProtection[] = [];

  for (const protection of plan.protections) {
    const priceChangeId = priceChangeIds.get(protection.variantId);
    if (!priceChangeId) continue;

    const label = `order ${protection.orderName}, ${protection.priceChange.title}`;
    try {
      const code = createCode();
      const discount = await createDiscount(protection, code);
      const { rows: inserted } = await pool.query<{ id: string }>(
        `insert into protections
           (price_change_id, order_id, order_name, line_item_id, customer_id, quantity, paid_price, amount,
            discount_id, discount_code, valid_from)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
        [
          priceChangeId,
          protection.orderId,
          protection.orderName,
          protection.lineItemId,
          protection.customerId,
          protection.quantity,
          protection.paidUnit,
          protection.amount,
          discount.id,
          code,
          protection.validFrom,
        ],
      );
      created.push(protection);
      await writeLog(
        'code_created',
        `Rabattkod på ${money.format(protection.amount)} skapad för ${label}. Gäller från ${date.format(new Date(protection.validFrom))}.`,
        { batchId, protectionId: Number(inserted[0].id), data: { orderName: protection.orderName, discountId: discount.id } },
      );
    } catch (err) {
      failures.push(`Rabattkoden kunde inte skapas för ${label}.`);
      await writeLog('code_failed', `Rabattkoden kunde inte skapas för ${label}: ${errorMessage(err)}`, {
        batchId,
        data: { orderName: protection.orderName, lineItemId: protection.lineItemId },
      });
    }
  }

  const summary = summarize(doneChanges, created);
  const status = failures.length === 0 ? 'applied' : doneChanges.length > 0 ? 'partial' : 'failed';
  await pool.query('update batches set status = $1, finished_at = now() where id = $2', [status, batchId]);
  await writeLog(
    'batch_finished',
    `Prisändring klar: ${count(summary.priceChanges, 'pris ändrat', 'priser ändrade')} och ${count(summary.codes, 'rabattkod', 'rabattkoder')} för ${money.format(summary.cost)}.` +
      (failures.length ? ` ${failures.length} fel, se raderna ovanför.` : ''),
    { batchId, data: { status, summary } },
  );

  let emails: EmailResult = { sent: 0, failed: 0 };
  if (created.length) {
    try {
      emails = await sendPendingEmails(batchId);
    } catch (err) {
      emails = { sent: 0, failed: summary.customers };
      await writeLog('email_failed', `Mejlen kunde inte skickas: ${errorMessage(err)}`, { batchId });
    }
  }

  res.json({ batchId, status, summary, failures, emails });
}
