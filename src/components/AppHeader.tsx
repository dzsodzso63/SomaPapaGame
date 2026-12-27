import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import './AppHeader.css';

/**
 * Az aloldalak tetején megjelenő egyszerű fejléc.
 * Csak a Soma & Papa logót (amire kattintva vissza lehet lépni a főmenübe)
 * és az aktuális alkalmazás nevét tartalmazza.
 */
interface AppHeaderProps {
  /** Az éppen megnyitott alkalmazás neve */
  appName: string;
}

export function AppHeader({ appName }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link
          to="/"
          className="app-header__logo-link"
          title="Vissza a főmenübe"
          aria-label="Vissza a főmenübe"
        >
          <Logo size={38} />
        </Link>

        <h1 className="app-header__title">{appName}</h1>
      </div>
    </header>
  );
}
