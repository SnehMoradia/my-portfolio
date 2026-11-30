import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { handlePortfolioApi } from './server/portfolioApi.mjs'

function portfolioApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (
      handler: (
        req: import('node:http').IncomingMessage,
        res: import('node:http').ServerResponse,
        next: () => void,
      ) => void,
    ) => void
  }) => {
    middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/')) {
        next()
        return
      }
      void handlePortfolioApi(req, res).then((handled) => {
        if (!handled) next()
      })
    })
  }

  return {
    name: 'portfolio-api-plugin',
    configureServer(server) {
      attachMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), portfolioApiPlugin()],
})
