import { useEffect, useState } from 'react';

type Status = 'loading' | 'ok' | 'error';

const messages: Record<Status, string> = {
  loading: 'Kontrollerar servern...',
  ok: 'Servern svarar.',
  error: 'Servern svarar inte.',
};

export function App() {
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => setStatus(res.ok ? 'ok' : 'error'))
      .catch(() => setStatus('error'));
  }, []);

  return (
    <main>
      <h1>Prisskydd</h1>
      <p>{messages[status]}</p>
    </main>
  );
}
