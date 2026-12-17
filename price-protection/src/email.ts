import { createHash } from 'node:crypto';
import { codeValidDays } from './batch.js';
import { pool } from './db.js';
import { writeLog } from './log.js';
import { shopifyGraphql } from './shopify.js';

const sender = 'Nodhem <onboarding@resend.dev>';
const storeUrl = 'https://nodhem.myshopify.com';
const subject = 'Priset har sänkts på något du köpt';
const day = 24 * 60 * 60 * 1000;

const theme = {
  font: "'DM Sans', Arial, sans-serif",
  background: '#faf8f5',
  surface: '#ffffff',
  text: '#1e2a33',
  muted: '#5a6670',
  border: '#e3dfd8',
  accent: '#1f5fa8',
  onAccent: '#ffffff',
  accentSoft: '#f0f4fa',
  radius: '8px',
  radiusLarge: '16px',
};

const money = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 2 });
const longDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' });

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

type CodeLine = {
  product: string;
  orderName: string;
  quantity: number;
  paidPrice: number;
  newPrice: number;
  amount: number;
  code: string;
  validFrom: Date;
  validTo: Date;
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

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function listOrders(lines: CodeLine[]) {
  const names = [...new Set(lines.map((line) => line.orderName))];
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} och ${names.at(-1)}`;
}

function codeCard(line: CodeLine) {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 0;color:${theme.muted}">${label}</td>` +
    `<td style="padding:4px 0;text-align:right">${value}</td></tr>`;

  return `
    <div style="margin:0 0 16px;padding:24px;border:1px solid ${theme.border};border-radius:${theme.radius};background:${theme.surface}">
      <p style="margin:0 0 4px;font-weight:700">${escapeHtml(line.product)}</p>
      <p style="margin:0 0 16px;color:${theme.muted}">Order ${escapeHtml(line.orderName)}, ${line.quantity} st</p>
      <table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">
        ${row('Du betalade', `${money.format(line.paidPrice)}/st`)}
        ${row('Nytt pris', `${money.format(line.newPrice)}/st`)}
        ${row('Du får tillbaka', `<strong>${money.format(line.amount)}</strong>`)}
      </table>
      <p style="margin:16px 0 4px;color:${theme.muted};font-size:14px">Din kod</p>
      <p style="margin:0;padding:12px;border-radius:${theme.radius};background:${theme.accentSoft};font-family:monospace;font-size:20px;letter-spacing:2px;text-align:center">${line.code}</p>
      <p style="margin:12px 0 0;color:${theme.muted};font-size:14px">Gäller från ${longDate.format(line.validFrom)} till ${longDate.format(line.validTo)}.</p>
    </div>`;
}

const rules = [
  'Koden är personlig och gäller bara för dig.',
  'Den kan användas en gång och går att kombinera med andra rabatter.',
  'Den börjar gälla när returrätten på din order har gått ut.',
  'Om du returnerar varan stängs koden av.',
];

function renderHtml(lines: CodeLine[], total: number) {
  return `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${theme.background};color:${theme.text};font-family:${theme.font};line-height:1.5">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:700">Nodhem</p>
    <div style="padding:32px 24px;border-radius:${theme.radiusLarge};background:${theme.surface}">
      <h1 style="margin:0 0 16px;font-size:24px;line-height:1.2">Du får tillbaka ${money.format(total)}</h1>
      <p style="margin:0 0 24px">Hej! Vi har sänkt priset på något du köpt hos oss (order ${escapeHtml(listOrders(lines))}). Du ska inte förlora på att ha handlat tidigt, så du får mellanskillnaden som ${lines.length === 1 ? 'en rabattkod' : 'rabattkoder'}.</p>
      ${lines.map(codeCard).join('')}
      <ul style="margin:8px 0 24px;padding-left:20px;color:${theme.muted};font-size:14px">
        ${rules.map((rule) => `<li style="margin:0 0 4px">${rule}</li>`).join('')}
      </ul>
      <a href="${storeUrl}" style="display:inline-block;padding:12px 24px;border-radius:${theme.radius};background:${theme.accent};color:${theme.onAccent};font-weight:700;text-decoration:none">Till butiken</a>
    </div>
    <p style="margin:24px 0 0;color:${theme.muted};font-size:12px;text-align:center">Nodhem är ett studentprojekt. Inga riktiga köp görs.</p>
  </div>
</body>
</html>`;
}

function renderText(lines: CodeLine[], total: number) {
  const codes = lines.map((line) =>
    [
      `${line.product} (order ${line.orderName}, ${line.quantity} st)`,
      `Du betalade ${money.format(line.paidPrice)}/st, nytt pris ${money.format(line.newPrice)}/st.`,
      `Du får tillbaka ${money.format(line.amount)}.`,
      `Kod: ${line.code}`,
      `Gäller från ${longDate.format(line.validFrom)} till ${longDate.format(line.validTo)}.`,
    ].join('\n'),
  );

  return [
    `Du får tillbaka ${money.format(total)}`,
    `Hej! Vi har sänkt priset på något du köpt hos oss (order ${listOrders(lines)}). Du ska inte förlora på att ha handlat tidigt, så du får mellanskillnaden som ${lines.length === 1 ? 'en rabattkod' : 'rabattkoder'}.`,
    ...codes,
    rules.join('\n'),
    `Till butiken: ${storeUrl}`,
    'Nodhem är ett studentprojekt. Inga riktiga köp görs.',
  ].join('\n\n');
}

async function sendEmail(to: string, lines: CodeLine[], idempotencyKey: string) {
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ from: sender, to: [to], subject, html: renderHtml(lines, total), text: renderText(lines, total) }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string };
  if (!res.ok) throw new Error(`Resend svarade ${res.status}${body.name ? ` (${body.name})` : ''}.`);
  return body.id ?? null;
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

  const ids = [...new Set(rows.flatMap((row) => [row.customerId, row.variantId]))];
  const nodes = await lookup(ids);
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
      validTo: new Date(row.validFrom.getTime() + codeValidDays * day),
    }));
    const links = {
      batchId: Number(groupBatch),
      protectionId: protectionIds.length === 1 ? protectionIds[0] : undefined,
    };
    const about = `kunden på order ${listOrders(lines)}`;

    try {
      const customer = nodes.get(customerId);
      const to = customer?.__typename === 'Customer' ? customer.defaultEmailAddress?.emailAddress : null;
      if (!to) throw new Error('Kunden har ingen e-postadress i Shopify.');

      const key = createHash('sha256').update(`price-protection:${protectionIds.join(',')}`).digest('base64url');
      const emailId = await sendEmail(to, lines, key);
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
      const reason = err instanceof Error ? err.message : String(err);
      await writeLog('email_failed', `Mejlet till ${about} kunde inte skickas. ${reason}`, {
        ...links,
        data: { customerId, protectionIds },
      });
    }
  }

  return result;
}
