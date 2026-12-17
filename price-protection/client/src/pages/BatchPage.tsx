import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  adjustmentError,
  isChanged,
  minimumPrice,
  parseNumber,
  planChanges,
  type Adjustment,
} from '../../../shared/pricing';
import { api } from '../api';
import { AdjustmentForm, type Draft } from '../components/AdjustmentForm';
import { BatchResultView, ConfirmSummary, type BatchResult } from '../components/ConfirmStep';
import { PreviewStep, type Preview } from '../components/PreviewStep';
import { ProductPicker } from '../components/ProductPicker';
import type { Product } from '../types';
import './BatchPage.css';

const steps = ['Välj produkter', 'Välj ändring', 'Förhandsgranska', 'Bekräfta'];

const noChange: Adjustment = { type: 'amount', direction: 'decrease', value: 0, setCompareAt: false };

type Products = { status: 'loading' | 'error' } | { status: 'done'; list: Product[] };
type PreviewState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'done'; preview: Preview };
type ApplyState = { status: 'idle' | 'running' } | { status: 'error'; message: string } | { status: 'done'; result: BatchResult };

const previewErrors: Record<string, string> = {
  products_changed: 'Produkterna har ändrats i Shopify sedan sidan laddades. Ladda om sidan och försök igen.',
  price_too_low: 'Någon produkt skulle få ett pris under 1 kr.',
  nothing_to_change: 'Inga priser ändras med det här valet.',
};

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function toAdjustment(draft: Draft): Adjustment | null {
  const value = parseNumber(draft.value);
  if (value === null) return null;
  return {
    type: draft.action === 'fixed' ? 'fixed' : draft.unit,
    direction: draft.action === 'increase' ? 'increase' : 'decrease',
    value,
    setCompareAt: draft.action !== 'increase' && draft.setCompareAt,
  };
}

export function BatchPage() {
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Products>({ status: 'loading' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<Draft>({ action: 'decrease', unit: 'percent', value: '', setCompareAt: false });
  const [preview, setPreview] = useState<PreviewState>({ status: 'loading' });
  const [applied, setApplied] = useState<ApplyState>({ status: 'idle' });

  const load = useCallback(async () => {
    setProducts({ status: 'loading' });
    try {
      const { ok, data } = await api<{ products: Product[] }>('/api/admin/products');
      setProducts(ok ? { status: 'done', list: data.products } : { status: 'error' });
    } catch {
      setProducts({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selectedProducts = useMemo(
    () => (products.status === 'done' ? products.list.filter((product) => selected.has(product.id)) : []),
    [products, selected],
  );

  const adjustment = toAdjustment(draft);
  const inputError =
    draft.value.trim() === '' ? null : adjustment ? adjustmentError(adjustment) : 'Skriv ett tal, till exempel 10.';
  const ready = adjustment !== null && inputError === null;
  const changes = planChanges(selectedProducts, ready ? adjustment : noChange);
  const tooLow = ready ? changes.filter((change) => change.newPrice < minimumPrice).length : 0;
  const error =
    inputError ?? (tooLow ? `${plural(tooLow, 'produkt', 'produkter')} skulle få ett pris under ${minimumPrice} kr.` : null);
  const changedCount = changes.filter(isChanged).length;
  const canPreview = ready && tooLow === 0 && changedCount > 0;
  const count = selected.size;

  const loadPreview = async () => {
    setStep(2);
    setPreview({ status: 'loading' });
    try {
      const { ok, data } = await api<Preview & { error?: string }>('/api/admin/batches/preview', {
        productIds: [...selected],
        adjustment,
      });
      if (ok) setPreview({ status: 'done', preview: data });
      else setPreview({ status: 'error', message: previewErrors[data.error ?? ''] ?? 'Förhandsgranskningen misslyckades.' });
    } catch {
      setPreview({ status: 'error', message: 'Servern svarar inte. Försök igen.' });
    }
  };

  const apply = async () => {
    setApplied({ status: 'running' });
    try {
      const { ok, data } = await api<BatchResult & { error?: string }>('/api/admin/batches', {
        productIds: [...selected],
        adjustment,
      });
      if (ok) setApplied({ status: 'done', result: data });
      else setApplied({ status: 'error', message: previewErrors[data.error ?? ''] ?? 'Prisändringen misslyckades. Se loggen.' });
    } catch {
      setApplied({ status: 'error', message: 'Servern svarade inte. Kontrollera loggen innan du försöker igen.' });
    }
  };

  const restart = () => {
    setStep(0);
    setSelected(new Set());
    setDraft({ action: 'decrease', unit: 'percent', value: '', setCompareAt: false });
    setApplied({ status: 'idle' });
    load();
  };

  return (
    <>
      <div className="page-header">
        <h1>Ny prisändring</h1>
        <p className="muted">
          Kunder som köpt en produkt de senaste 14 dagarna får mellanskillnaden som rabattkod när priset sänks.
        </p>
      </div>

      <ol className="steps" aria-label="Steg">
        {steps.map((title, index) => (
          <li
            key={title}
            className="steps__item"
            data-done={index < step || undefined}
            aria-current={index === step ? 'step' : undefined}
          >
            <span className="steps__number" aria-hidden="true">
              {index + 1}
            </span>
            <span className="steps__title">{title}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          {products.status === 'loading' && <p className="muted">Hämtar produkter från Shopify...</p>}
          {products.status === 'error' && (
            <div className="batch__error">
              <p>Produkterna gick inte att hämta.</p>
              <button type="button" className="button button--secondary button--small" onClick={load}>
                Försök igen
              </button>
            </div>
          )}
          {products.status === 'done' && (
            <ProductPicker products={products.list} selected={selected} onChange={setSelected} />
          )}

          <div className="action-bar">
            <span aria-live="polite">
              {count === 0 ? 'Inga produkter valda' : `${plural(count, 'produkt', 'produkter')} vald${count === 1 ? '' : 'a'}`}
            </span>
            <div className="action-bar__buttons">
              {count > 0 && (
                <button type="button" className="button button--secondary" onClick={() => setSelected(new Set())}>
                  Rensa
                </button>
              )}
              <button type="button" className="button" disabled={count === 0} onClick={() => setStep(1)}>
                Nästa
              </button>
            </div>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <AdjustmentForm draft={draft} onChange={setDraft} error={error} ready={ready} changes={changes} />

          <div className="action-bar">
            <span aria-live="polite">
              {canPreview ? `${plural(changedCount, 'pris', 'priser')} ändras` : 'Ange hur priset ska ändras'}
            </span>
            <div className="action-bar__buttons">
              <button type="button" className="button button--secondary" onClick={() => setStep(0)}>
                Tillbaka
              </button>
              <button type="button" className="button" disabled={!canPreview} onClick={loadPreview}>
                Nästa
              </button>
            </div>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          {preview.status === 'loading' && <p className="muted">Letar efter ordrar från de senaste 14 dagarna...</p>}
          {preview.status === 'error' && <p className="batch__error">{preview.message}</p>}
          {preview.status === 'done' && (
            <PreviewStep preview={preview.preview} lowering={draft.action !== 'increase'} />
          )}

          <div className="action-bar">
            <span aria-live="polite">
              {preview.status === 'done'
                ? `${plural(preview.preview.summary.priceChanges, 'pris', 'priser')} ändras, ${plural(preview.preview.summary.codes, 'kod', 'koder')} skapas`
                : 'Förhandsgranskning'}
            </span>
            <div className="action-bar__buttons">
              <button type="button" className="button button--secondary" onClick={() => setStep(1)}>
                Tillbaka
              </button>
              <button
                type="button"
                className="button"
                disabled={preview.status !== 'done'}
                onClick={() => {
                  setApplied({ status: 'idle' });
                  setStep(3);
                }}
              >
                Nästa
              </button>
            </div>
          </div>
        </>
      )}

      {step === 3 && preview.status === 'done' && applied.status !== 'done' && (
        <>
          <ConfirmSummary summary={preview.preview.summary} />
          {applied.status === 'error' && <p className="batch__error">{applied.message}</p>}

          <div className="action-bar">
            <span aria-live="polite">
              {applied.status === 'running' ? 'Ändrar priser och skapar koder...' : 'Sista steget'}
            </span>
            <div className="action-bar__buttons">
              <button
                type="button"
                className="button button--secondary"
                disabled={applied.status === 'running'}
                onClick={() => setStep(2)}
              >
                Tillbaka
              </button>
              <button
                type="button"
                className="button"
                disabled={applied.status === 'running' || applied.status === 'error'}
                onClick={apply}
              >
                Ändra priser nu
              </button>
            </div>
          </div>
        </>
      )}

      {step === 3 && applied.status === 'done' && <BatchResultView result={applied.result} onRestart={restart} />}
    </>
  );
}
