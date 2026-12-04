import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Ścieżki względne: działa na GitHub Pages pod /<nazwa-repo>/, lokalnie i z dowolnego podkatalogu.
  // Aplikacja nie ma routera opartego na ścieżkach, więc nic więcej nie trzeba ustawiać.
  base: './',
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
