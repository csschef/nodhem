import type { ReactNode } from 'react';
import { Link } from '../router';
import { LogoMark } from './LogoMark';
import './AdminLayout.css';

const pages = [
  { path: '/', label: 'Prisändring' },
  { path: '/log', label: 'Logg' },
];

type AdminLayoutProps = { path: string; onLogout: () => void; children: ReactNode };

export function AdminLayout({ path, onLogout, children }: AdminLayoutProps) {
  return (
    <>
      <header className="admin-header">
        <div className="admin-header__inner">
          <Link to="/" className="admin-header__brand">
            <LogoMark className="admin-header__mark" />
            <span>Nodhem</span>
            <span className="admin-header__product">Prisskydd</span>
          </Link>

          <nav className="admin-header__nav" aria-label="Huvudmeny">
            {pages.map((page) => (
              <Link key={page.path} to={page.path} className="admin-header__link" current={path === page.path}>
                {page.label}
              </Link>
            ))}
          </nav>

          <button type="button" className="button button--secondary button--small admin-header__logout" onClick={onLogout}>
            Logga ut
          </button>
        </div>
      </header>

      <main className="admin-main">{children}</main>
    </>
  );
}
