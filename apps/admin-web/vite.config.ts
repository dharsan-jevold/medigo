import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.MEDIGO_BASE_PATH || '/admin/',
  envDir: '../../',
  plugins: [react()],
});
