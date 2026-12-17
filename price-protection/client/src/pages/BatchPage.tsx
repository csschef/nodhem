import './BatchPage.css';

const steps = [
  { title: 'Välj produkter', text: 'Sök och markera de produkter som ska få nytt pris.' },
  { title: 'Välj ändring', text: 'Sänk med procent, med kronor eller sätt ett nytt pris.' },
  { title: 'Förhandsgranska', text: 'Se nya priser, vilka kunder som får prisskydd och vad det kostar.' },
  { title: 'Bekräfta', text: 'Priserna ändras i Shopify och kunderna får sina koder.' },
];

export function BatchPage() {
  return (
    <>
      <div className="page-header">
        <h1>Ny prisändring</h1>
        <p className="muted">
          Kunder som köpt en produkt de senaste 14 dagarna får mellanskillnaden som rabattkod när priset sänks.
        </p>
      </div>

      <ol className="steps">
        {steps.map((step, index) => (
          <li key={step.title} className="steps__item card" aria-current={index === 0 ? 'step' : undefined}>
            <span className="steps__number" aria-hidden="true">
              {index + 1}
            </span>
            <h2 className="steps__title">{step.title}</h2>
            <p className="muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
