import { useEffect, useState } from 'react';
import { api, sessionExpiredEvent } from './api';
import { AdminLayout } from './components/AdminLayout';
import { BatchPage } from './pages/BatchPage';
import { LoginPage } from './pages/LoginPage';
import { LogPage } from './pages/LogPage';
import { usePath } from './router';

type Auth = 'checking' | 'in' | 'out';

function NotFound() {
  return (
    <div className="page-header">
      <h1>Sidan finns inte</h1>
      <p className="muted">Välj en sida i menyn ovanför.</p>
    </div>
  );
}

export function App() {
  const [auth, setAuth] = useState<Auth>('checking');
  const path = usePath();

  useEffect(() => {
    api<{ authenticated: boolean }>('/api/session')
      .then(({ data }) => setAuth(data.authenticated ? 'in' : 'out'))
      .catch(() => setAuth('out'));

    const expire = () => setAuth('out');
    window.addEventListener(sessionExpiredEvent, expire);
    return () => window.removeEventListener(sessionExpiredEvent, expire);
  }, []);

  const logout = async () => {
    await api('/api/logout', {}).catch(() => undefined);
    setAuth('out');
  };

  if (auth === 'checking') return null;
  if (auth === 'out') return <LoginPage onLogin={() => setAuth('in')} />;

  return (
    <AdminLayout path={path} onLogout={logout}>
      {path === '/' && <BatchPage />}
      {path === '/log' && <LogPage />}
      {path !== '/' && path !== '/log' && <NotFound />}
    </AdminLayout>
  );
}
