import { ImpressumApp } from './impressum/ImpressumApp';
import { MoonwalkingApp } from './moonwalking/MoonwalkingApp';
import { UrtamadasApp } from './urtamadas/UrtamadasApp';
import type { AppDefinition } from './types';

/**
 * Az összes alkalmazás listája (nyilvántartása).
 *
 * ÚJ ALKALMAZÁS HOZZÁADÁSA:
 * 1. Hozzatok létre egy új mappát itt: `src/apps/uj-app/`
 * 2. Írjátok meg benne a React komponenst (pl. `UjApp.tsx`)
 * 3. Importáljátok ide felül, és adjatok hozzá egy új elemet az `APPS` tömbhöz!
 *
 * A főmenü és az aloldal útvonala automatikusan meg fog jelenni.
 */
export const APPS: AppDefinition[] = [
  {
    id: 'urtamadas',
    name: 'Űrtámadás',
    description: 'Csillagos űr háttér irányítható űrhajóval!',
    icon: '🚀',
    path: '/urtamadas',
    component: UrtamadasApp,
  },
  {
    id: 'moonwalking',
    name: 'Moonwalking',
    description: 'Michael Jackson hátrafelé siklik a koncertszínpadon!',
    icon: '🎩',
    path: '/moonwalking',
    component: MoonwalkingApp,
  },
  {
    id: 'impresszum',
    name: 'Impresszum',
    description: 'Kik készítik ezeket az alkalmazásokat?',
    icon: '👋',
    path: '/impresszum',
    component: ImpressumApp,
  },
];
