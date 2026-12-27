import { Link } from 'react-router-dom';
import { APPS } from '../apps/registry';
import { Logo } from '../components/Logo';
import './HomePage.css';

/**
 * A főoldal (főmenü).
 * Automatikusan végigmegy az `APPS` listán (`.map()` segítségével),
 * és minden alkalmazáshoz kirajzol egy kattintható kártyát.
 */
export function HomePage() {
  return (
    <div className="home">
      <header className="home__hero">
        <Logo size={64} />
        <h1 className="home__title">Soma &amp; Papa</h1>
        <p className="home__subtitle">Válassz egy alkalmazást a menüből!</p>
      </header>

      <main className="home__menu">
        <div className="home__grid">
          {APPS.map((app) => (
            <Link key={app.id} to={app.path} className="app-card">
              <span className="app-card__icon" aria-hidden="true">
                {app.icon}
              </span>
              <div className="app-card__body">
                <h2 className="app-card__name">{app.name}</h2>
                <p className="app-card__description">{app.description}</p>
              </div>
              <span className="app-card__arrow" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
