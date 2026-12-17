import { formatPrice } from '../format';
import './PreviewStep.css';

export type PreviewProtection = {
  lineItemId: string;
  orderName: string;
  createdAt: string;
  title: string;
  quantity: number;
  paidUnit: number;
  newPrice: number;
  amount: number;
  validFrom: string;
};

export type Summary = { priceChanges: number; codes: number; customers: number; orders: number; cost: number };

export type Preview = { protections: PreviewProtection[]; summary: Summary };

const dateFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short' });

export function SummaryTiles({ summary }: { summary: Summary }) {
  const tiles = [
    { label: 'Priser som ändras', value: String(summary.priceChanges) },
    { label: 'Kunder med prisskydd', value: String(summary.customers) },
    { label: 'Rabattkoder', value: String(summary.codes) },
    { label: 'Kostnad för butiken', value: formatPrice(summary.cost) },
  ];

  return (
    <dl className="tiles">
      {tiles.map((tile) => (
        <div key={tile.label} className="tiles__item card">
          <dt className="muted">{tile.label}</dt>
          <dd className="tiles__value">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PreviewStep({ preview, lowering }: { preview: Preview; lowering: boolean }) {
  const { protections, summary } = preview;

  return (
    <div className="preview">
      <SummaryTiles summary={summary} />

      {protections.length === 0 ? (
        <p className="preview__empty card muted">
          {lowering
            ? 'Ingen har köpt de här produkterna de senaste 14 dagarna, så inga rabattkoder skapas.'
            : 'Priserna höjs, så inga rabattkoder skapas.'}
        </p>
      ) : (
        <div className="card preview__table">
          <h2 className="preview__heading">Rabattkoder som skapas</h2>
          <table className="price-table">
            <thead>
              <tr>
                <th scope="col">Order och produkt</th>
                <th scope="col">Antal</th>
                <th scope="col">Betalt per st</th>
                <th scope="col">Nytt pris</th>
                <th scope="col">Kodens värde</th>
                <th scope="col">Gäller från</th>
              </tr>
            </thead>
            <tbody>
              {protections.map((protection) => (
                <tr key={protection.lineItemId}>
                  <th scope="row">
                    <span className="preview__order">{protection.orderName}</span>
                    <span className="muted"> {protection.title}</span>
                  </th>
                  <td>{protection.quantity}</td>
                  <td>{formatPrice(protection.paidUnit)}</td>
                  <td>{formatPrice(protection.newPrice)}</td>
                  <td className="preview__amount">{formatPrice(protection.amount)}</td>
                  <td>{dateFormat.format(new Date(protection.validFrom))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted preview__note">
        Varje orderrad får en egen kod som bara kunden kan använda, en gång. Koden gäller från 21 dagar efter köpet,
        så att en retur hinner komma in först.
      </p>
    </div>
  );
}
