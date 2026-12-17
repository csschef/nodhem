import { isChanged, minimumPrice, type PlannedChange } from '../../../shared/pricing';
import { formatPrice } from '../format';
import { Segmented } from './Segmented';
import './AdjustmentForm.css';

export type Action = 'decrease' | 'increase' | 'fixed';
export type Unit = 'percent' | 'amount';
export type Draft = { action: Action; unit: Unit; value: string; setCompareAt: boolean };

type AdjustmentFormProps = {
  draft: Draft;
  onChange: (draft: Draft) => void;
  error: string | null;
  ready: boolean;
  changes: PlannedChange[];
};

const valueLabels: Record<Action, string> = {
  decrease: 'Sänk med',
  increase: 'Höj med',
  fixed: 'Nytt pris',
};

function difference(change: PlannedChange) {
  const diff = change.newPrice - change.oldPrice;
  if (diff === 0) return 'Oförändrat';
  return `${diff > 0 ? '+' : '-'}${formatPrice(Math.abs(diff))}`;
}

export function AdjustmentForm({ draft, onChange, error, ready, changes }: AdjustmentFormProps) {
  const unit = draft.action === 'fixed' || draft.unit === 'amount' ? 'kr' : '%';

  return (
    <div className="adjustment">
      <div className="adjustment__form card">
        <Segmented
          legend="Vad ska hända med priset?"
          name="action"
          value={draft.action}
          options={[
            { value: 'decrease', label: 'Sänk' },
            { value: 'increase', label: 'Höj' },
            { value: 'fixed', label: 'Nytt pris' },
          ]}
          onChange={(action) => onChange({ ...draft, action })}
        />

        {draft.action !== 'fixed' && (
          <Segmented
            legend="Hur mycket?"
            name="unit"
            value={draft.unit}
            options={[
              { value: 'percent', label: 'Procent' },
              { value: 'amount', label: 'Kronor' },
            ]}
            onChange={(next) => onChange({ ...draft, unit: next })}
          />
        )}

        <div className="field adjustment__value">
          <label className="field__label" htmlFor="adjustment-value">
            {valueLabels[draft.action]}
          </label>
          <div className="field__control">
            <input
              id="adjustment-value"
              className="field__input adjustment__input"
              inputMode="decimal"
              autoComplete="off"
              value={draft.value}
              aria-invalid={error ? true : undefined}
              aria-describedby="adjustment-error"
              onChange={(event) => onChange({ ...draft, value: event.target.value })}
            />
            <span className="adjustment__unit" aria-hidden="true">
              {unit}
            </span>
          </div>
          <p id="adjustment-error" className="field__error" aria-live="polite">
            {error}
          </p>
        </div>

        {draft.action !== 'increase' && (
          <div className="adjustment__compare">
            <label className="adjustment__check">
              <input
                type="checkbox"
                className="checkbox"
                checked={draft.setCompareAt}
                onChange={(event) => onChange({ ...draft, setCompareAt: event.target.checked })}
              />
              <span>Visa det gamla priset som jämförpris</span>
            </label>
            <p className="muted adjustment__note">
              Butiken visar då det gamla priset överstruket. Enligt prisinformationslagen ska det vara det lägsta
              priset de senaste 30 dagarna.
            </p>
          </div>
        )}
      </div>

      <div className="card adjustment__preview">
        <h2 className="adjustment__heading">Nya priser</h2>
        <table className="price-table">
          <thead>
            <tr>
              <th scope="col">Produkt</th>
              <th scope="col">Nu</th>
              <th scope="col">Nytt pris</th>
              <th scope="col">Skillnad</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((change) => (
              <tr
                key={change.variantId}
                data-unchanged={!isChanged(change) || undefined}
                data-invalid={(ready && change.newPrice < minimumPrice) || undefined}
              >
                <th scope="row">{change.title}</th>
                <td>{formatPrice(change.oldPrice)}</td>
                <td>
                  {ready && change.newCompareAt !== null && change.newCompareAt > change.newPrice && (
                    <s className="muted">{formatPrice(change.newCompareAt)}</s>
                  )}{' '}
                  {ready && formatPrice(change.newPrice)}
                </td>
                <td>{ready && difference(change)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
