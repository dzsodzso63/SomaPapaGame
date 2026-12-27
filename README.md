# Soma & Papa

Ez **Soma és Papa** közös programozós projektje!  
Egy React + TypeScript + Vite webes alkalmazás, amely egy főmenüből és hozzá tartozó kis alkalmazásokból (aloldalakból) áll.

---

## Indítás a számítógépen

1. Nyiss egy terminált a projekt mappájában.
2. Ha még nem telepítetted a csomagokat (pl. új gépen):
   ```bash
   npm install
   ```
3. Indítsd el a fejlesztői szervert:
   ```bash
   npm run dev
   ```
4. A terminálban meg fog jelenni két cím, valami hasonló:
   ```text
   ➜  Local:   http://localhost:5173/
   ➜  Network: http://192.168.1.42:5173/
   ```
   A gépen a **Local** címet nyisd meg a böngészőben.

---

## Tesztelés Soma telefonján (otthoni WiFi-n)

A `vite.config.ts` fájlban már be van kapcsolva a `host: true` opció, így nagyon egyszerű telefonon kipróbálni:

1. Győződjetek meg róla, hogy a **számítógép és Soma telefonja ugyanarra az otthoni WiFi hálózatra** csatlakozik.
2. Indítsátok el a gépen a fejlesztői szervert:
   ```bash
   npm run dev
   ```
3. Nézzétek meg a terminálban a **`Network:`** kezdetű címet (pl. `http://192.168.1.42:5173/`).
4. Írjátok be pontosan ezt a címet Soma telefonjának böngészőjébe (Safari vagy Chrome).
5. **Tipp:** Amikor a gépen elmentetek egy módosítást a kódban, Soma telefonján is **azonnal, automatikusan frissül** az oldal!

> Ha a telefonon nem töltődik be az oldal, érdemes ellenőrizni a Mac-en a **Rendszerbeállítások → Hálózat → Tűzfal** (Firewall) menüben, hogy a `node` engedélyezve van-e a bejövő kapcsolatokhoz.

---

## Hogyan adjatok hozzá új alkalmazást?

Minden új alkalmazást 3 egyszerű lépésben tudtok felvenni:

1. Hozzatok létre egy új mappát a `src/apps/` mappában (pl. `src/apps/kitalalos/`).
2. Írjatok bele egy React komponenst (pl. `KitalalosApp.tsx`).
3. Vegyétek fel egy új elemként a `src/apps/registry.ts` fájlban az `APPS` listába:
   ```ts
   {
     id: 'kitalalos',
     name: 'Számkitaláló',
     description: 'Találd ki, melyik számra gondolt a gép!',
     icon: '🎲',
     path: '/kitalalos',
     component: KitalalosApp,
   }
   ```

A főmenü kártyája és az aloldal (a fejléccel, logóval és az alkalmazás nevével) automatikusan elkészül!

---

## Feltöltés GitHubra

1. Hozzatok létre egy új, üres repository-t a GitHubon (pl. `SomaPapaGame` néven).
2. A projekt mappájában futtassátok a következő parancsokat:
   ```bash
   git add .
   git commit -m "Első verzió: főmenü és Impresszum"
   git remote add origin https://github.com/<FELHASZNALONEV>/SomaPapaGame.git
   git push -u origin main
   ```
3. Ha később interneten is elérhetővé akarjátok tenni (ingyenesen, GitHub Pages-en), a `npm run build` parancs elkészíti a kész weboldalt a `dist/` mappába (a `HashRouter` és a `base: './'` beállítás már elő van készítve hozzá!).

---

## A projekt felépítése

- `src/main.tsx` – Itt indul el a React alkalmazás.
- `src/App.tsx` – Az útvonalak (főmenü és aloldalak) kezelése.
- `src/pages/HomePage.tsx` – A főmenü oldala.
- `src/components/AppHeader.tsx` – Az aloldalak tetején lévő fejléc (logó + alkalmazás neve).
- `src/components/Logo.tsx` – A Soma & Papa logó.
- `src/apps/types.ts` – A TypeScript típusdefiníció egy alkalmazáshoz.
- `src/apps/registry.ts` – Az alkalmazások listája.
- `src/apps/impressum/ImpressumApp.tsx` – Az első alkalmazás (Impresszum).
