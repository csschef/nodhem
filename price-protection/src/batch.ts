import type { Request, Response } from 'express';
import {
  adjustmentError,
  isChanged,
  minimumPrice,
  planChanges,
  type Adjustment,
  type PlannedChange,
} from '../shared/pricing.js';
import { pool } from './db.js';
import { fetchProducts } from './products.js';
import { shopifyGraphql } from './shopify.js';

export const protectionDays = 14;
export const waitingDays = 21;
export const minimumCodeAmount = 1;
export const codeValidDays = 365;
const day = 24 * 60 * 60 * 1000;

export type BatchRequest = { productIds: string[]; adjustment: Adjustment };

type OrderLine = {
  orderId: string;
  orderName: string;
  createdAt: string;
  customerId: string;
  lineItemId: string;
  variantId: string;
  quantity: number;
  paidUnit: number;
};

export type PlannedProtection = OrderLine & {
  priceChange: PlannedChange;
  amount: number;
  validFrom: string;
};

type OrderPage = {
  orders: {
    nodes: {
      id: string;
      name: string;
      createdAt: string;
      cancelledAt: string | null;
      customer: { id: string } | null;
      lineItems: {
        nodes: {
          id: string;
          currentQuantity: number;
          variant: { id: string } | null;
          discountedUnitPriceAfterAllDiscountsSet: { shopMoney: { amount: string } };
        }[];
      };
    }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
};

const types = ['percent', 'amount', 'fixed'];
const directions = ['decrease', 'increase'];

export function parseBatchRequest(body: unknown): BatchRequest | null {
  const { productIds, adjustment } = (body ?? {}) as Record<string, unknown>;
  const { type, direction, value, setCompareAt } = (adjustment ?? {}) as Record<string, unknown>;

  if (!Array.isArray(productIds) || productIds.length === 0 || productIds.length > 250) return null;
  if (!productIds.every((id) => typeof id === 'string' && id.startsWith('gid://shopify/Product/'))) return null;
  if (!types.includes(type as string) || !directions.includes(direction as string)) return null;
  if (typeof value !== 'number' || typeof setCompareAt !== 'boolean') return null;

  const parsed = { type, direction, value, setCompareAt } as Adjustment;
  if (adjustmentError(parsed)) return null;
  return { productIds: [...new Set(productIds as string[])], adjustment: parsed };
}

async function fetchRecentOrderLines(variantIds: Set<string>) {
  const since = Date.now() - protectionDays * day;
  const searchFrom = new Date(since - day).toISOString().slice(0, 10);
  const lines: OrderLine[] = [];
  let cursor: string | null = null;

  do {
    const { orders }: OrderPage = await shopifyGraphql<OrderPage>(
      `query ($cursor: String, $query: String!) {
        orders(first: 25, after: $cursor, query: $query, sortKey: CREATED_AT) {
          nodes {
            id
            name
            createdAt
            cancelledAt
            customer { id }
            lineItems(first: 30) {
              nodes {
                id
                currentQuantity
                variant { id }
                discountedUnitPriceAfterAllDiscountsSet { shopMoney { amount } }
              }
            }
          }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { cursor, query: `created_at:>=${searchFrom}` },
    );

    for (const order of orders.nodes) {
      if (order.cancelledAt || !order.customer || Date.parse(order.createdAt) < since) continue;
      for (const line of order.lineItems.nodes) {
        if (!line.variant || !variantIds.has(line.variant.id) || line.currentQuantity < 1) continue;
        lines.push({
          orderId: order.id,
          orderName: order.name,
          createdAt: order.createdAt,
          customerId: order.customer.id,
          lineItemId: line.id,
          variantId: line.variant.id,
          quantity: line.currentQuantity,
          paidUnit: Number(line.discountedUnitPriceAfterAllDiscountsSet.shopMoney.amount),
        });
      }
    }
    cursor = orders.pageInfo.hasNextPage ? orders.pageInfo.endCursor : null;
  } while (cursor);

  return lines;
}

async function alreadyCompensated(lineItemIds: string[]) {
  const { rows } = await pool.query<{ line_item_id: string; amount: string }>(
    `select line_item_id, sum(amount) as amount
     from protections
     where line_item_id = any($1) and status <> 'disabled'
     group by line_item_id`,
    [lineItemIds],
  );
  return new Map(rows.map((row) => [row.line_item_id, Math.round(Number(row.amount) * 100)]));
}

export function calculateProtections(
  changes: PlannedChange[],
  lines: OrderLine[],
  compensatedCents: Map<string, number>,
): PlannedProtection[] {
  const byVariant = new Map(changes.map((change) => [change.variantId, change]));

  return lines.flatMap((line) => {
    const priceChange = byVariant.get(line.variantId);
    if (!priceChange) return [];

    const owedCents = (Math.round(line.paidUnit * 100) - priceChange.newPrice * 100) * line.quantity;
    const amountCents = owedCents - (compensatedCents.get(line.lineItemId) ?? 0);
    if (amountCents < minimumCodeAmount * 100) return [];

    return [
      {
        ...line,
        priceChange,
        amount: amountCents / 100,
        validFrom: new Date(Date.parse(line.createdAt) + waitingDays * day).toISOString(),
      },
    ];
  });
}

export async function planBatch({ productIds, adjustment }: BatchRequest) {
  const wanted = new Set(productIds);
  const products = (await fetchProducts()).filter((product) => wanted.has(product.id));
  if (products.length !== wanted.size) return { error: 'products_changed' as const };

  const changes = planChanges(products, adjustment).filter(isChanged);
  if (changes.some((change) => change.newPrice < minimumPrice)) return { error: 'price_too_low' as const };
  if (changes.length === 0) return { error: 'nothing_to_change' as const };

  const lowered = new Set(changes.filter((change) => change.newPrice < change.oldPrice).map((change) => change.variantId));
  const lines = lowered.size ? await fetchRecentOrderLines(lowered) : [];
  const compensated = await alreadyCompensated(lines.map((line) => line.lineItemId));
  const protections = calculateProtections(changes, lines, compensated);

  return { changes, protections };
}

export function summarize(changes: PlannedChange[], protections: PlannedProtection[]) {
  return {
    priceChanges: changes.length,
    codes: protections.length,
    customers: new Set(protections.map((protection) => protection.customerId)).size,
    orders: new Set(protections.map((protection) => protection.orderId)).size,
    cost: protections.reduce((sum, protection) => sum + Math.round(protection.amount * 100), 0) / 100,
  };
}

export async function previewBatch(req: Request, res: Response) {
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

  res.json({
    changes: plan.changes,
    protections: plan.protections.map((protection) => ({
      lineItemId: protection.lineItemId,
      orderName: protection.orderName,
      createdAt: protection.createdAt,
      title: protection.priceChange.title,
      quantity: protection.quantity,
      paidUnit: protection.paidUnit,
      newPrice: protection.priceChange.newPrice,
      amount: protection.amount,
      validFrom: protection.validFrom,
    })),
    summary: summarize(plan.changes, plan.protections),
  });
}
