import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import './LogPage.css';

type LogEntry = { id: string; type: string; message: string; createdAt: string };
type LogState = { status: 'loading' | 'error' } | { status: 'done'; entries: LogEntry[]; pendingEmails: number };

const typeLabels: Record<string, string> = {
  login: 'Inloggning',
  logout: 'Utloggning',
  login_locked: 'Spärr',
  batch_started: 'Prisändring',
  price_changed: 'Nytt pris',
  price_change_failed: 'Fel',
  code_created: 'Rabattkod',
  code_failed: 'Fel',
  email_sent: 'Mejl',
  email_failed: 'Fel',
  code_reduced: 'Retur',
  code_disabled: 'Retur',
  refund_checked: 'Retur',
  refund_failed: 'Fel',
  batch_finished: 'Klar',
};

const timeFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium' });

export function LogPage() {
  const [log, setLog] = useState<LogState>({ status: 'loading' });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);

  const load = useCallback(async () => {
    setLog({ status: 'loading' });
    try {
      const { ok, data } = await api<{ entries: LogEntry[]; pendingEmails: number }>('/api/admin/log');
      setLog(ok ? { status: 'done', entries: data.entries, pendingEmails: data.pendingEmails } : { status: 'error' });
    } catch {
      setLog({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function sendEmails() {
    setSending(true);
    setSendError(false);
    try {
      const { ok } = await api('/api/admin/emails/send-pending', {});
      setSendError(!ok);
    } catch {
      setSendError(true);
    }
    setSending(false);
    load();
  }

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

      {log.status === 'done' && log.pendingEmails > 0 && (
        <div className="log__pending">
          <p>
            {log.pendingEmails === 1 ? 'En kund har' : `${log.pendingEmails} kunder har`} inte fått mejl om sin
            rabattkod.
          </p>
          <button type="button" className="button button--small" disabled={sending} onClick={sendEmails}>
            {sending ? 'Skickar...' : 'Skicka mejlen'}
          </button>
        </div>
      )}
      {sendError && <p className="log__error log__send-error">Mejlen gick inte att skicka. Försök igen.</p>}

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
