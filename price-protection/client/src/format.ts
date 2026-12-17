const whole = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', minimumFractionDigits: 2 });

export function formatPrice(value: string | number) {
  const amount = Number(value);
  return Number.isInteger(amount) ? whole.format(amount) : exact.format(amount);
}
