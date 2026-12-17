import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { ProductPicker } from '../components/ProductPicker';
import type { Product } from '../types';
import './BatchPage.css';

const steps = ['Välj produkter', 'Välj ändring', 'Förhandsgranska', 'Bekräfta'];

type Products = { status: 'loading' | 'error' } | { status: 'done'; list: Product[] };

export function BatchPage() {
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Products>({ status: 'loading' });
  const [selected, setSelected] = useState<Set<string>>(new Set());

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

  const count = selected.size;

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
              {count === 0 ? 'Inga produkter valda' : `${count} ${count === 1 ? 'produkt' : 'produkter'} vald${count === 1 ? '' : 'a'}`}
            </span>
            <div className="action-bar__buttons">
              {count > 0 && (
                <button type="button" className="button button--secondary" onClick={() => setSelected(new Set())}>
                  Rensa
                </button>
              )}
              <button type="button" className="button" disabled={count === 0} onClick={() => setStep(1)}>
                Nästa: välj ändring
              </button>
            </div>
          </div>
        </>
      )}

      {step === 1 && (
        <div className="action-bar">
          <span>
            {count} {count === 1 ? 'produkt' : 'produkter'} vald{count === 1 ? '' : 'a'}
          </span>
          <button type="button" className="button button--secondary" onClick={() => setStep(0)}>
            Tillbaka
          </button>
        </div>
      )}
    </>
  );
}
