import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const frontend = fileURLToPath(new URL('.', import.meta.url))
const bundledPackages = fileURLToPath(new URL('../node_modules', import.meta.url))
const backendPort = Number(process.env.ACCOUNTABLE_BACKEND_PORT ?? 8765)

export default defineConfig({
  root: frontend,
  plugins: [
    react(), tailwindcss(),
    {
      name: 'accountable-local-files',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          let path: string
          try { path = decodeURIComponent((request.url ?? '').split('?')[0]) }
          catch { response.statusCode = 400; response.end('Invalid request'); return }
          const privatePath = /^\/(?:data|backend|docs|\.git|tests)(?:\/|$)/i.test(path)
          const runtimeFile = /\.(?:db|sqlite3?)(?:-(?:wal|shm|journal))?$/i.test(path)
          if (privatePath || runtimeFile) {
            response.statusCode = 404
            response.end('Not found')
            return
          }
          next()
        })
      },
    },
  ],
  publicDir: false,
  optimizeDeps: {
    include: [
      'react', 'react-dom/client', 'react-router-dom', '@tanstack/react-query', '@tanstack/react-table',
      'lucide-react', 'sonner', 'react-hook-form', '@hookform/resolvers/zod', 'zod',
      '@radix-ui/react-alert-dialog', '@radix-ui/react-dialog', '@radix-ui/react-popover',
      '@dnd-kit/core', '@dnd-kit/sortable', 'recharts',
    ],
  },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173),
    strictPort: true,
    allowedHosts: ['localhost'],
    fs: {
      strict: true,
      allow: [frontend, bundledPackages],
      deny: ['**/.env*', '**/.git/**', '**/*.db*', '**/*.sqlite*', '**/*.pem', '**/*.key'],
    },
    proxy: {
      '/api': { target: `http://127.0.0.1:${backendPort}`, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    globals: true,
    restoreMocks: true,
  },
})
