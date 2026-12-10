import { createHmac } from 'node:crypto';
import type { Request, Response } from 'express';
import { shopifyGraphql } from './shopify.js';

type ReviewInput = { productId: string; rating: number; title: string; text: string };

type ReviewContext = {
  product: { reviews: { value: string } | null } | null;
  customer: { firstName: string | null; lastName: string | null } | null;
  orders: { nodes: { lineItems: { nodes: { product: { id: string } | null }[] } }[] };
};

type UserError = { message: string; code: string | null };

function parseReview(body: unknown): ReviewInput | null {
  const { productId, rating, title, text } = (body ?? {}) as Record<string, unknown>;
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanText = typeof text === 'string' ? text.trim() : '';
  const stars = Number(rating);

  if (typeof productId !== 'string' || !/^\d+$/.test(productId)) return null;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return null;
  if (cleanTitle.length < 1 || cleanTitle.length > 80) return null;
  if (cleanText.length < 1 || cleanText.length > 2000) return null;

  return { productId, rating: stars, title: cleanTitle, text: cleanText };
}

function displayName(customer: ReviewContext['customer']) {
  const first = customer?.firstName?.trim();
  const last = customer?.lastName?.trim();
  if (!first) return 'Kund';
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

function reviewHandle(productId: string, customerId: string) {
  const customerHash = createHmac('sha256', process.env.SHOPIFY_CLIENT_SECRET ?? '')
    .update(customerId)
    .digest('hex')
    .slice(0, 16);
  return `${productId}-${customerHash}`;
}

export async function createReview(req: Request, res: Response) {
  const customerId: string | null = res.locals.customerId;
  if (!customerId) {
    res.status(401).json({ error: 'login_required' });
    return;
  }

  const review = parseReview(req.body);
  if (!review) {
    res.status(400).json({ error: 'invalid_review' });
    return;
  }

  const productGid = `gid://shopify/Product/${review.productId}`;
  const context = await shopifyGraphql<ReviewContext>(
    `query ($product: ID!, $customer: ID!, $orders: String!) {
      product(id: $product) { reviews: metafield(namespace: "custom", key: "reviews") { value } }
      customer(id: $customer) { firstName lastName }
      orders(first: 50, query: $orders) { nodes { lineItems(first: 50) { nodes { product { id } } } } }
    }`,
    { product: productGid, customer: `gid://shopify/Customer/${customerId}`, orders: `customer_id:${customerId}` },
  );

  if (!context.product) {
    res.status(404).json({ error: 'product_not_found' });
    return;
  }

  const verified = context.orders.nodes.some((order) =>
    order.lineItems.nodes.some((line) => line.product?.id === productGid),
  );

  const { metaobjectCreate: created } = await shopifyGraphql<{
    metaobjectCreate: { metaobject: { id: string } | null; userErrors: UserError[] };
  }>(
    `mutation ($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
        metaobject { id }
        userErrors { message code }
      }
    }`,
    {
      metaobject: {
        type: 'nodhem_review',
        handle: reviewHandle(review.productId, customerId),
        capabilities: { publishable: { status: 'DRAFT' } },
        fields: [
          { key: 'product', value: productGid },
          { key: 'rating', value: JSON.stringify({ value: String(review.rating), scale_min: '1', scale_max: '5' }) },
          { key: 'title', value: review.title },
          { key: 'body', value: review.text },
          { key: 'author', value: displayName(context.customer) },
          { key: 'verified', value: String(verified) },
          { key: 'submitted_at', value: new Date().toISOString().slice(0, 10) },
        ],
      },
    },
  );

  if (created.userErrors.some((error) => error.code === 'TAKEN')) {
    res.status(409).json({ error: 'already_reviewed' });
    return;
  }
  if (!created.metaobject) throw new Error(`Review not created: ${JSON.stringify(created.userErrors)}`);

  const current: string[] = context.product.reviews ? JSON.parse(context.product.reviews.value) : [];
  const { metafieldsSet } = await shopifyGraphql<{ metafieldsSet: { userErrors: UserError[] } }>(
    `mutation ($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) { userErrors { message code } }
    }`,
    {
      metafields: [
        {
          ownerId: productGid,
          namespace: 'custom',
          key: 'reviews',
          type: 'list.metaobject_reference',
          value: JSON.stringify([created.metaobject.id, ...current]),
        },
      ],
    },
  );
  if (metafieldsSet.userErrors.length) {
    throw new Error(`Review not linked to product: ${JSON.stringify(metafieldsSet.userErrors)}`);
  }

  res.status(201).json({ status: 'pending' });
}
