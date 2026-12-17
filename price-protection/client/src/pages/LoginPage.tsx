import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { LogoMark } from '../components/LogoMark';
import './LoginPage.css';

type LoginResponse = { error?: string; attemptsLeft?: number; minutes?: number };

function errorMessage(status: number, data: LoginResponse) {
  if (status === 401 && data.attemptsLeft === 0) return 'Fel lösenord. Spärrad i 15 minuter.';
  if (status === 401) return `Fel lösenord. ${data.attemptsLeft} försök kvar.`;
  if (status === 429) return `För många försök. Vänta ${data.minutes ?? 15} minuter.`;
  return 'Något gick fel. Försök igen snart.';
}

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('Skriv lösenordet.');
      return;
    }

    setSending(true);
    try {
      const { ok, status, data } = await api<LoginResponse>('/api/login', { password });
      if (ok) {
        onLogin();
        return;
      }
      setError(errorMessage(status, data));
      setPassword('');
    } catch {
      setError(errorMessage(0, {}));
    }
    setSending(false);
  };

  return (
    <main className="login">
      <div className="login__card card">
        <div className="login__brand">
          <LogoMark className="login__mark" />
          <span>Nodhem</span>
        </div>
        <h1 className="login__title">Prisskydd</h1>
        <p className="muted">Logga in för att ändra priser och läsa loggen.</p>

        <form className="login__form" noValidate onSubmit={submit}>
          <div className="field">
            <label className="field__label" htmlFor="password">
              Lösenord
            </label>
            <div className="field__control">
              <input
                id="password"
                className="field__input login__input"
                type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                value={password}
                aria-invalid={error ? true : undefined}
                aria-describedby="password-error"
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError('');
                }}
              />
              <button
                type="button"
                className="login__toggle"
                aria-pressed={visible}
                onClick={() => setVisible(!visible)}
              >
                {visible ? 'Dölj' : 'Visa'}
                <span className="visually-hidden"> lösenordet</span>
              </button>
            </div>
            <p id="password-error" className="field__error" aria-live="polite">
              {error}
            </p>
          </div>

          <button className="button login__submit" type="submit" disabled={sending}>
            {sending ? 'Loggar in...' : 'Logga in'}
          </button>
        </form>
      </div>
    </main>
  );
}
