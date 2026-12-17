import { codeValidDays } from './batch.js';

const storeUrl = 'https://nodhem.myshopify.com';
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

export type Email = { subject: string; html: string; text: string };

export type CodeLine = {
  product: string;
  orderName: string;
  quantity: number;
  paidPrice: number;
  newPrice: number;
  amount: number;
  code: string;
  validFrom: Date;
};

export type CodeChange = {
  protectionId: number;
  customerId: string;
  orderName: string;
  product: string;
  code: string;
  oldAmount: number;
  newAmount: number;
  returned: number;
  cancelled: boolean;
  validFrom: Date;
};

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function listOrders(names: string[]) {
  const unique = [...new Set(names)];
  return unique.length === 1 ? unique[0] : `${unique.slice(0, -1).join(', ')} och ${unique.at(-1)}`;
}

function validity(validFrom: Date) {
  const validTo = new Date(validFrom.getTime() + codeValidDays * day);
  return `Gäller från ${longDate.format(validFrom)} till ${longDate.format(validTo)}.`;
}

function row(label: string, value: string) {
  return (
    `<tr><td style="padding:4px 0;color:${theme.muted}">${label}</td>` +
    `<td style="padding:4px 0;text-align:right">${value}</td></tr>`
  );
}

function card(product: string, details: string, rows: string[], code: string, footnote: string, disabled = false) {
  const codeStyle = disabled
    ? `color:${theme.muted};background:${theme.background};text-decoration:line-through`
    : `color:${theme.text};background:${theme.accentSoft}`;
  return `
    <div style="margin:0 0 16px;padding:24px;border:1px solid ${theme.border};border-radius:${theme.radius};background:${theme.surface}">
      <p style="margin:0 0 4px;font-weight:700">${escapeHtml(product)}</p>
      <p style="margin:0 0 16px;color:${theme.muted}">${escapeHtml(details)}</p>
      <table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">${rows.join('')}</table>
      <p style="margin:16px 0 4px;color:${theme.muted};font-size:14px">${disabled ? 'Avstängd kod' : 'Din kod'}</p>
      <p style="margin:0;padding:12px;border-radius:${theme.radius};font-family:monospace;font-size:20px;letter-spacing:2px;text-align:center;${codeStyle}">${code}</p>
      <p style="margin:12px 0 0;color:${theme.muted};font-size:14px">${footnote}</p>
    </div>`;
}

function page(subject: string, heading: string, intro: string, content: string, notes: string[]) {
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
      <h1 style="margin:0 0 16px;font-size:24px;line-height:1.2">${heading}</h1>
      <p style="margin:0 0 24px">${escapeHtml(intro)}</p>
      ${content}
      ${notes.length ? `<ul style="margin:8px 0 0;padding-left:20px;color:${theme.muted};font-size:14px">${notes.map((note) => `<li style="margin:0 0 4px">${note}</li>`).join('')}</ul>` : ''}
      <p style="margin:24px 0 0"><a href="${storeUrl}" style="display:inline-block;padding:12px 24px;border-radius:${theme.radius};background:${theme.accent};color:${theme.onAccent};font-weight:700;text-decoration:none">Till butiken</a></p>
    </div>
    <p style="margin:24px 0 0;color:${theme.muted};font-size:12px;text-align:center">Nodhem är ett studentprojekt. Inga riktiga köp görs.</p>
  </div>
</body>
</html>`;
}

function textPage(heading: string, intro: string, blocks: string[], notes: string[]) {
  return [
    heading,
    intro,
    ...blocks,
    notes.join('\n'),
    `Till butiken: ${storeUrl}`,
    'Nodhem är ett studentprojekt. Inga riktiga köp görs.',
  ].join('\n\n');
}

const codeRules = [
  'Koden är personlig och gäller bara för dig.',
  'Den börjar gälla när returrätten på din order har gått ut.',
  'Den kan användas vid ett köp och går att kombinera med andra rabatter.',
  'Koden gäller varorna men inte frakten. Handlar du för mindre än kodens värde går resten förlorad, så spara den gärna till ett större köp.',
  'Returnerar du något sänks koden, och returnerar du allt stängs den av.',
];

export function codesEmail(lines: CodeLine[]): Email {
  const subject = 'Priset har sänkts på något du köpt';
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const heading = `Du får tillbaka ${money.format(total)}`;
  const intro = `Hej! Vi har sänkt priset på något du köpt hos oss (order ${listOrders(lines.map((line) => line.orderName))}). Du ska inte förlora på att ha handlat tidigt, så du får mellanskillnaden som ${lines.length === 1 ? 'en rabattkod' : 'rabattkoder'}.`;

  const cards = lines.map((line) =>
    card(
      line.product,
      `Order ${line.orderName}, ${line.quantity} st`,
      [
        row('Du betalade', `${money.format(line.paidPrice)}/st`),
        row('Nytt pris', `${money.format(line.newPrice)}/st`),
        row('Du får tillbaka', `<strong>${money.format(line.amount)}</strong>`),
      ],
      line.code,
      validity(line.validFrom),
    ),
  );
  const blocks = lines.map((line) =>
    [
      `${line.product} (order ${line.orderName}, ${line.quantity} st)`,
      `Du betalade ${money.format(line.paidPrice)}/st, nytt pris ${money.format(line.newPrice)}/st.`,
      `Du får tillbaka ${money.format(line.amount)}.`,
      `Kod: ${line.code}`,
      validity(line.validFrom),
    ].join('\n'),
  );

  return {
    subject,
    html: page(subject, heading, intro, cards.join(''), codeRules),
    text: textPage(heading, intro, blocks, codeRules),
  };
}

export function changeEmail(change: CodeChange): Email {
  const disabled = change.newAmount === 0;
  const subject = disabled ? 'Din rabattkod gäller inte längre' : 'Din rabattkod har ändrats';
  const heading = disabled ? subject : `Din rabattkod är nu värd ${money.format(change.newAmount)}`;
  const reason = change.cancelled
    ? `Order ${change.orderName} har avbrutits.`
    : `Du har returnerat ${change.returned} st ${change.product} från order ${change.orderName}.`;
  const intro = disabled
    ? `${reason} Prisskyddet gäller bara varor du behåller, så koden på ${money.format(change.oldAmount)} är avstängd.`
    : `${reason} Prisskyddet gäller bara varor du behåller, så vi har sänkt koden från ${money.format(change.oldAmount)} till ${money.format(change.newAmount)}.`;
  const footnote = disabled ? 'Koden går inte längre att använda.' : validity(change.validFrom);
  const notes = disabled
    ? []
    : ['Allt annat är som förut: koden är personlig, kan användas en gång och går att kombinera med andra rabatter.'];

  const rows = disabled
    ? [row('Värde', money.format(change.oldAmount))]
    : [row('Tidigare värde', money.format(change.oldAmount)), row('Nytt värde', `<strong>${money.format(change.newAmount)}</strong>`)];
  const block = [
    `${change.product} (order ${change.orderName})`,
    disabled
      ? `Kod: ${change.code} (avstängd)`
      : `Tidigare värde ${money.format(change.oldAmount)}, nytt värde ${money.format(change.newAmount)}.\nKod: ${change.code}`,
    footnote,
  ].join('\n');

  return {
    subject,
    html: page(subject, heading, intro, card(change.product, `Order ${change.orderName}`, rows, change.code, footnote, disabled), notes),
    text: textPage(heading, intro, [block], notes),
  };
}
