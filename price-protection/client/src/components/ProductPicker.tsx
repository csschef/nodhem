import { useEffect, useMemo, useRef, useState } from 'react';
import { formatPrice } from '../format';
import type { Product } from '../types';
import './ProductPicker.css';

type ProductPickerProps = {
  products: Product[];
  selected: Set<string>;
  onChange: (selected: Set<string>) => void;
};

function priceRange(product: Product) {
  const prices = product.variants.map((variant) => Number(variant.price));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? formatPrice(low) : `${formatPrice(low)} till ${formatPrice(high)}`;
}

export function ProductPicker({ products, selected, onChange }: ProductPickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(
    () => [...new Set(products.flatMap((product) => product.categories))].sort((a, b) => a.localeCompare(b, 'sv')),
    [products],
  );

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return products.filter(
      (product) =>
        (!category || product.categories.includes(category)) &&
        (!search || product.title.toLowerCase().includes(search)),
    );
  }, [products, query, category]);

  const visibleSelected = visible.filter((product) => selected.has(product.id)).length;
  const allVisibleSelected = visible.length > 0 && visibleSelected === visible.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = visibleSelected > 0 && !allVisibleSelected;
    }
  }, [visibleSelected, allVisibleSelected]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  const toggleVisible = () => {
    const next = new Set(selected);
    for (const product of visible) {
      if (allVisibleSelected) next.delete(product.id);
      else next.add(product.id);
    }
    onChange(next);
  };

  return (
    <div className="picker">
      <div className="picker__filters">
        <div className="field">
          <label className="field__label" htmlFor="product-search">
            Sök produkt
          </label>
          <input
            id="product-search"
            className="field__input"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="picker__chips" role="group" aria-label="Kategori">
          {[null, ...categories].map((name) => (
            <button
              key={name ?? 'all'}
              type="button"
              className="chip"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name ?? 'Alla'}
            </button>
          ))}
        </div>
      </div>

      <div className="picker__list card">
        <label className="picker__header">
          <input
            ref={selectAllRef}
            type="checkbox"
            className="checkbox"
            checked={allVisibleSelected}
            disabled={visible.length === 0}
            onChange={toggleVisible}
          />
          <span>Markera alla som visas ({visible.length})</span>
        </label>

        {visible.length === 0 && <p className="picker__empty muted">Inga produkter matchar sökningen.</p>}

        <ul className="picker__rows">
          {visible.map((product) => (
            <li key={product.id}>
              <label className="picker__row" data-selected={selected.has(product.id) || undefined}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={selected.has(product.id)}
                  onChange={() => toggle(product.id)}
                />
                {product.image ? (
                  <img className="picker__image" src={product.image} alt="" loading="lazy" />
                ) : (
                  <span className="picker__image" aria-hidden="true" />
                )}
                <span className="picker__info">
                  <span className="picker__title">{product.title}</span>
                  <span className="picker__meta muted">
                    {product.categories.join(', ')}
                    {product.variants.length > 1 && ` · ${product.variants.length} varianter`}
                    {product.status !== 'ACTIVE' && ' · Ej publicerad'}
                  </span>
                </span>
                <span className="picker__price">
                  {product.variants.length === 1 && product.variants[0].compareAtPrice && (
                    <s className="muted">{formatPrice(product.variants[0].compareAtPrice)}</s>
                  )}
                  {priceRange(product)}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
