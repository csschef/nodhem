import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import './LogPage.css';

type LogEntry = { id: string; type: string; message: string; createdAt: string };
type LogState = { status: 'loading' | 'error' } | { status: 'done'; entries: LogEntry[] };

const typeLabels: Record<string, string> = {
  login: 'Inloggning',
  logout: 'Utloggning',
  login_locked: 'Spärr',
  batch_started: 'Prisändring',
  price_changed: 'Nytt pris',
  price_change_failed: 'Fel',
  code_created: 'Rabattkod',
  code_failed: 'Fel',
  batch_finished: 'Klar',
};

const timeFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium' });

export function LogPage() {
  const [log, setLog] = useState<LogState>({ status: 'loading' });

  const load = useCallback(async () => {
    setLog({ status: 'loading' });
    try {
      const { ok, data } = await api<{ entries: LogEntry[] }>('/api/admin/log');
      setLog(ok ? { status: 'done', entries: data.entries } : { status: 'error' });
    } catch {
      setLog({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <div className="page-header log__header">
        <h1>Logg</h1>
        <p className="muted">Allt prisskyddet gör, med det senaste först.</p>
        <button
          type="button"
          className="button button--secondary button--small log__refresh"
          disabled={log.status === 'loading'}
          onClick={load}
        >
          Uppdatera
        </button>
      </div>

      {log.status === 'loading' && <p className="muted">Hämtar loggen...</p>}
      {log.status === 'error' && <p className="log__error">Loggen gick inte att hämta. Försök igen.</p>}
      {log.status === 'done' && log.entries.length === 0 && <p className="muted">Loggen är tom.</p>}

      {log.status === 'done' && log.entries.length > 0 && (
        <ol className="log card">
          {log.entries.map((entry) => (
            <li key={entry.id} className="log__entry">
              <time className="log__time muted" dateTime={entry.createdAt}>
                {timeFormat.format(new Date(entry.createdAt))}
              </time>
              <span className="log__type" data-type={entry.type}>
                {typeLabels[entry.type] ?? entry.type}
              </span>
              <span className="log__message">{entry.message}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
