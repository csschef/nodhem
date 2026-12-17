export type AdjustmentType = 'percent' | 'amount' | 'fixed';
export type Direction = 'decrease' | 'increase';

export type Adjustment = {
  type: AdjustmentType;
  direction: Direction;
  value: number;
  setCompareAt: boolean;
};

export type PricedVariant = { price: string; compareAtPrice: string | null };

const limits: Record<AdjustmentType, Record<Direction, number>> = {
  percent: { decrease: 90, increase: 100 },
  amount: { decrease: 100000, increase: 100000 },
  fixed: { decrease: 1000000, increase: 1000000 },
};

export const minimumPrice = 1;

export function parseNumber(input: string) {
  const value = Number(input.trim().replace(',', '.'));
  return input.trim() === '' || !Number.isFinite(value) ? null : value;
}

export function adjustmentError(adjustment: Adjustment) {
  const { type, direction, value } = adjustment;
  const max = limits[type][direction];
  if (!Number.isFinite(value) || value <= 0) return 'Ange ett värde större än 0.';
  if (type === 'fixed' && value < minimumPrice) return `Priset måste vara minst ${minimumPrice} kr.`;
  if (value > max) return type === 'percent' ? `Högst ${max} %.` : `Högst ${max.toLocaleString('sv-SE')} kr.`;
  return null;
}

export function newPrice(oldPrice: number, { type, direction, value }: Adjustment) {
  if (type === 'fixed') return Math.floor(value);

  const oldCents = Math.round(oldPrice * 100);
  const changeCents = Math.round(type === 'percent' ? (oldCents * value) / 100 : value * 100);
  const newCents = direction === 'decrease' ? oldCents - changeCents : oldCents + changeCents;
  return Math.floor(newCents / 100);
}

export function newCompareAt(variant: PricedVariant, price: number, adjustment: Adjustment) {
  const oldPrice = Number(variant.price);
  const current = variant.compareAtPrice === null ? null : Number(variant.compareAtPrice);
  if (!adjustment.setCompareAt || price >= oldPrice) return current;
  return current !== null && current > oldPrice ? current : oldPrice;
}

type ProductLike = {
  id: string;
  title: string;
  variants: ({ id: string; title: string } & PricedVariant)[];
};

export type PlannedChange = {
  productId: string;
  variantId: string;
  title: string;
  oldPrice: number;
  newPrice: number;
  oldCompareAt: number | null;
  newCompareAt: number | null;
};

export function planChanges(products: ProductLike[], adjustment: Adjustment): PlannedChange[] {
  return products.flatMap((product) =>
    product.variants.map((variant) => {
      const price = newPrice(Number(variant.price), adjustment);
      return {
        productId: product.id,
        variantId: variant.id,
        title: product.variants.length > 1 ? `${product.title}, ${variant.title}` : product.title,
        oldPrice: Number(variant.price),
        newPrice: price,
        oldCompareAt: variant.compareAtPrice === null ? null : Number(variant.compareAtPrice),
        newCompareAt: newCompareAt(variant, price, adjustment),
      };
    }),
  );
}

export function isChanged(change: PlannedChange) {
  return change.newPrice !== change.oldPrice || change.newCompareAt !== change.oldCompareAt;
}
