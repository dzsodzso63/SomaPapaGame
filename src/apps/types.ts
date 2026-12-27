import type { ComponentType } from 'react';

/**
 * Ez a TypeScript interfész (sablon) leírja, milyen adatokból áll
 * egy-egy alkalmazás a menünkben.
 *
 * Ha később új alkalmazást adtok hozzá, a TypeScript segít ellenőrizni,
 * hogy egyetlen fontos mező se maradjon ki!
 */
export interface AppDefinition {
  /** Egyedi azonosító (pl. "impresszum" vagy "amoba") */
  id: string;
  /** Az alkalmazás neve, ami a menüben és az aloldal fejlécében megjelenik */
  name: string;
  /** Rövid leírás a főmenü kártyájára */
  description: string;
  /** Egy kedves emoji vagy rövid ikon a főmenübe */
  icon: string;
  /** Az aloldal címe (pl. "/impresszum") */
  path: string;
  /** Maga a React komponens, ami az aloldalon betöltődik */
  component: ComponentType;
}
