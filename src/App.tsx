import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { APPS } from './apps/registry';
import { AppHeader } from './components/AppHeader';
import { HomePage } from './pages/HomePage';

/**
 * A teljes alkalmazás gyökérkomponense, amely az útvonalakat (Routing) kezeli.
 *
 * Miért HashRouter-t használunk?
 * Mert a címek így néznek ki: `/#/impresszum`. Ez azért szuper, mert később
 * GitHub Pages-en publikálva sem ad 404-es hibát, ha valaki frissíti az oldalt!
 */
export function App() {
  return (
    <HashRouter>
      <Routes>
        {/* Főmenü */}
        <Route path="/" element={<HomePage />} />

        {/* Minden regisztrált alkalmazás kap egy saját aloldalt,
            a tetején a közös fejléccel (logó + alkalmazás neve) */}
        {APPS.map((app) => {
          const AppComponent = app.component;
          return (
            <Route
              key={app.id}
              path={app.path}
              element={
                <div className="app-page">
                  <AppHeader appName={app.name} />
                  <main>
                    <AppComponent />
                  </main>
                </div>
              }
            />
          );
        })}

        {/* Ha valaki ismeretlen címre téved, visszairányítjuk a főmenübe */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
