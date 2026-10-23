import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // O back não tem CORS. O proxy faz o navegador falar só com o :5173
    // e o Vite repassa /api para o back (:3000). Assim o back fica intacto.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
