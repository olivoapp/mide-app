/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Rutas relativas: funciona en la raíz de un dominio o en una subcarpeta (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    // Compatible con iPhones con iOS 14 o más nuevo.
    target: ['es2020', 'safari14'],
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Excel: solo se descarga al exportar.
            { name: 'exceljs', test: /node_modules[\\/]exceljs/ },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
