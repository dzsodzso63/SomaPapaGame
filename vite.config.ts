import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A Vite konfigurációja – itt állítjuk be a build és a fejlesztői szerver működését.
export default defineConfig({
  plugins: [react()],

  // Relatív elérési utak használata, hogy később GitHub Pages-en is hibátlanul fusson.
  base: './',

  server: {
    // A `host: true` engedélyezi, hogy a helyi WiFi hálózaton más eszközről (pl. telefonról)
    // is meg lehessen nyitni az alkalmazást a számítógép helyi IP-címén keresztül.
    host: true,
    port: 5173,
  },
});
