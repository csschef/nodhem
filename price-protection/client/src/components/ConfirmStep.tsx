import { formatPrice } from '../format';
import { Link } from '../router';
import { SummaryTiles, type Summary } from './PreviewStep';
import './ConfirmStep.css';

export type BatchResult = {
  batchId: number;
  status: 'applied' | 'partial' | 'failed';
  summary: Summary;
  failures: string[];
  emails: { sent: number; failed: number };
};

const resultTitles: Record<BatchResult['status'], string> = {
  applied: 'Klart! Priserna är ändrade.',
  partial: 'Klart, men något gick fel.',
  failed: 'Prisändringen misslyckades.',
};

export function ConfirmSummary({ summary }: { summary: Summary }) {
  return (
    <div className="confirm card">
      <h2>Är allt rätt?</h2>
      <p>
        {summary.priceChanges} {summary.priceChanges === 1 ? 'pris ändras' : 'priser ändras'} direkt i butiken
        {summary.codes > 0 && (
          <>
            , och {summary.codes} {summary.codes === 1 ? 'rabattkod' : 'rabattkoder'} för totalt{' '}
            <strong>{formatPrice(summary.cost)}</strong> skapas åt {summary.customers}{' '}
            {summary.customers === 1 ? 'kund' : 'kunder'}
          </>
        )}
        .
      </p>
      <p className="muted">
        Servern räknar om allt en gång till innan något ändras, så att priserna och ordrarna är aktuella. Det går inte
        att ångra med en knapp, men allt som händer skrivs i loggen.
      </p>
    </div>
  );
}

export function BatchResultView({ result, onRestart }: { result: BatchResult; onRestart: () => void }) {
  const { sent, failed } = result.emails;
  const failures = failed
    ? [...result.failures, `${failed} mejl kunde inte skickas. Du kan skicka dem igen från loggen.`]
    : result.failures;
  const status = result.status === 'applied' && failed ? 'partial' : result.status;

  return (
    <div className="result">
      <div className="result__status card" data-status={status}>
        <h2>{resultTitles[status]}</h2>
        {sent > 0 && <p>{sent === 1 ? 'En kund har' : `${sent} kunder har`} fått mejl med sin rabattkod.</p>}
        {failures.length > 0 && (
          <ul className="result__failures">
            {failures.map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        )}
      </div>

      <SummaryTiles summary={result.summary} />

      <div className="result__actions">
        <button type="button" className="button" onClick={onRestart}>
          Ny prisändring
        </button>
        <Link to="/log" className="button button--secondary">
          Visa loggen
        </Link>
      </div>
    </div>
  );
}
