import { Logo } from '../../components/Logo';
import './ImpressumApp.css';

/**
 * Az első alkalmazásunk: az Impresszum.
 * Egyszerűen bemutatja, kik készítik az oldal alkalmazásait.
 */
export function ImpressumApp() {
  return (
    <section className="impressum">
      <div className="impressum__card">
        <div className="impressum__logo">
          <Logo size={72} />
        </div>

        <h2 className="impressum__heading">Soma és Papa</h2>

        <p className="impressum__text">
          Mi vagyunk <strong>Soma és Papa</strong>, akik ezeket az
          alkalmazásokat csinálják.
        </p>
      </div>
    </section>
  );
}
