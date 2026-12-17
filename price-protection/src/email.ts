import { createHash } from 'node:crypto';
import { pool } from './db.js';
import { changeEmail, codesEmail, listOrders, type CodeChange, type CodeLine, type Email } from './email-templates.js';
import { writeLog } from './log.js';
import { shopifyGraphql } from './shopify.js';

const sender = 'Nodhem <onboarding@resend.dev>';

type PendingRow = {
  id: string;
  batchId: string;
  customerId: string;
  orderName: string;
  variantId: string;
  quantity: number;
  paidPrice: string;
  newPrice: string;
  amount: string;
  code: string;
  validFrom: Date;
};

type LookupNode =
  | { __typename: 'Customer'; id: string; defaultEmailAddress: { emailAddress: string | null } | null }
  | { __typename: 'ProductVariant'; id: string; title: string; product: { title: string } }
  | null;

export type EmailResult = { sent: number; failed: number };

const pendingQuery = `
  from protections p
  join price_changes pc on pc.id = p.price_change_id
  where p.status = 'active' and p.email_sent_at is null and p.discount_code is not null`;

export async function countPendingEmails() {
  const { rows } = await pool.query<{ count: string }>(
    `select count(distinct (pc.batch_id, p.customer_id)) as count ${pendingQuery}`,
  );
  return Number(rows[0].count);
}

async function lookup(ids: string[]) {
  const found = new Map<string, LookupNode>();
  for (let i = 0; i < ids.length; i += 250) {
    const { nodes } = await shopifyGraphql<{ nodes: LookupNode[] }>(
      `query ($ids: [ID!]!) {
        nodes(ids: $ids) {
          __typename
          ... on Customer { id defaultEmailAddress { emailAddress } }
          ... on ProductVariant { id title product { title } }
        }
      }`,
      { ids: ids.slice(i, i + 250) },
    );
    for (const node of nodes) if (node) found.set(node.id, node);
  }
  return found;
}

function productName(node: LookupNode) {
  if (node?.__typename !== 'ProductVariant') return 'En produkt du köpt';
  return node.title === 'Default Title' ? node.product.title : `${node.product.title}, ${node.title}`;
}

function emailAddress(node: LookupNode | undefined) {
  const address = node?.__typename === 'Customer' ? node.defaultEmailAddress?.emailAddress : null;
  if (!address) throw new Error('Kunden har ingen e-postadress i Shopify.');
  return address;
}

function idempotencyKey(text: string) {
  return createHash('sha256').update(text).digest('base64url');
}

async function sendEmail(to: string, email: Email, key: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ from: sender, to: [to], ...email }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string };
  if (!res.ok) throw new Error(`Resend svarade ${res.status}${body.name ? ` (${body.name})` : ''}.`);
  return body.id ?? null;
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

export async function sendPendingEmails(batchId: number | null = null): Promise<EmailResult> {
  const { rows } = await pool.query<PendingRow>(
    `select p.id, pc.batch_id as "batchId", p.customer_id as "customerId", p.order_name as "orderName",
            pc.variant_id as "variantId", p.quantity, p.paid_price as "paidPrice", pc.new_price as "newPrice",
            p.amount, p.discount_code as code, p.valid_from as "validFrom"
     ${pendingQuery} and ($1::bigint is null or pc.batch_id = $1)
     order by p.id`,
    [batchId],
  );
  if (rows.length === 0) return { sent: 0, failed: 0 };

  const groups = new Map<string, PendingRow[]>();
  for (const row of rows) {
    const key = `${row.batchId}:${row.customerId}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  if (!process.env.RESEND_API_KEY) {
    await writeLog('email_failed', `${groups.size} mejl skickades inte eftersom RESEND_API_KEY saknas.`, {
      batchId: batchId ?? undefined,
    });
    return { sent: 0, failed: groups.size };
  }

  const nodes = await lookup([...new Set(rows.flatMap((row) => [row.customerId, row.variantId]))]);
  const result: EmailResult = { sent: 0, failed: 0 };

  for (const group of groups.values()) {
    const { batchId: groupBatch, customerId } = group[0];
    const protectionIds = group.map((row) => Number(row.id));
    const lines: CodeLine[] = group.map((row) => ({
      product: productName(nodes.get(row.variantId) ?? null),
      orderName: row.orderName,
      quantity: row.quantity,
      paidPrice: Number(row.paidPrice),
      newPrice: Number(row.newPrice),
      amount: Number(row.amount),
      code: row.code,
      validFrom: row.validFrom,
    }));
    const links = {
      batchId: Number(groupBatch),
      protectionId: protectionIds.length === 1 ? protectionIds[0] : undefined,
    };
    const about = `kunden på order ${listOrders(lines.map((line) => line.orderName))}`;

    try {
      const to = emailAddress(nodes.get(customerId));
      const emailId = await sendEmail(to, codesEmail(lines), idempotencyKey(`price-protection:${protectionIds.join(',')}`));
      await pool.query('update protections set email_sent_at = now(), updated_at = now() where id = any($1::bigint[])', [
        protectionIds,
      ]);
      result.sent++;
      await writeLog(
        'email_sent',
        `Mejl med ${lines.length === 1 ? 'en rabattkod' : `${lines.length} rabattkoder`} skickat till ${about}.`,
        { ...links, data: { customerId, protectionIds, emailId } },
      );
    } catch (err) {
      result.failed++;
      await writeLog('email_failed', `Mejlet till ${about} kunde inte skickas. ${errorMessage(err)}`, {
        ...links,
        data: { customerId, protectionIds },
      });
    }
  }

  return result;
}

export async function sendChangeEmails(changes: CodeChange[]) {
  try {
    if (!process.env.RESEND_API_KEY) {
      await writeLog('email_failed', `${changes.length} mejl om ändrade koder skickades inte eftersom RESEND_API_KEY saknas.`);
      return;
    }

    const nodes = await lookup([...new Set(changes.map((change) => change.customerId))]);

    for (const change of changes) {
      const about = `kunden på order ${change.orderName}`;
      const links = { protectionId: change.protectionId, data: { customerId: change.customerId } };
      try {
        const to = emailAddress(nodes.get(change.customerId));
        const key = idempotencyKey(`price-protection-change:${change.protectionId}:${change.newAmount.toFixed(2)}`);
        await sendEmail(to, changeEmail(change), key);
        await writeLog('email_sent', `Mejl om ${change.newAmount ? 'sänkt' : 'avstängd'} rabattkod skickat till ${about}.`, links);
      } catch (err) {
        await writeLog('email_failed', `Mejlet om ändrad rabattkod till ${about} kunde inte skickas. ${errorMessage(err)}`, links);
      }
    }
  } catch (err) {
    await writeLog('email_failed', `Mejlen om ändrade rabattkoder kunde inte skickas: ${errorMessage(err)}`).catch(() => {});
  }
}
