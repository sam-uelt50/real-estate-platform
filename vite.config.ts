import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-core',
              test: /[\\/]node_modules[\\/]three[\\/]/,
            },
            {
              name: 'react-three-fiber',
              test: /[\\/]node_modules[\\/]@react-three[\\/]fiber[\\/]/,
            },
            {
              name: 'react-three-drei',
              test: /[\\/]node_modules[\\/]@react-three[\\/]drei[\\/]/,
            },
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](?:react|react-dom|react-router|react-router-dom)[\\/]/,
            },
            {
              name: 'motion-vendor',
              test: /[\\/]node_modules[\\/]framer-motion[\\/]/,
            },
            {
              name: 'gsap-vendor',
              test: /[\\/]node_modules[\\/]gsap[\\/]/,
            },
          ],
        },
      },
    },
  },
})
