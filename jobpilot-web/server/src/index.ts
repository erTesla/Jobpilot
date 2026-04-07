import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import staticFiles from '@fastify/static'
import { WebSocketServer } from 'ws'
import type WebSocket from 'ws'
import path from 'path'
import { initDatabase } from './db'
import { setClients } from './broadcast'
import settingsRoutes from './routes/settings'
import jobsRoutes from './routes/jobs'
import applyRoutes from './routes/apply'
import resumeRoutes from './routes/resume'
import llmRoutes from './routes/llm'
import statsRoutes from './routes/stats'

const PORT = parseInt(process.env.PORT ?? '3000', 10)

async function main() {
  initDatabase()
  console.log('Database initialised')

  const fastify = Fastify({ logger: { level: 'warn' } })

  await fastify.register(cors, { origin: true })
  await fastify.register(multipart, { limits: { fileSize: 20 * 1024 * 1024 } })

  // API routes
  await fastify.register(settingsRoutes, { prefix: '/api' })
  await fastify.register(jobsRoutes, { prefix: '/api' })
  await fastify.register(applyRoutes, { prefix: '/api' })
  await fastify.register(resumeRoutes, { prefix: '/api' })
  await fastify.register(llmRoutes, { prefix: '/api' })
  await fastify.register(statsRoutes, { prefix: '/api' })

  // Serve built client files
  const clientDist = path.join(__dirname, '..', 'public')
  await fastify.register(staticFiles, {
    root: clientDist,
    wildcard: false,
    decorateReply: true,
  })

  // SPA fallback
  fastify.setNotFoundHandler((req, reply) => {
    if (!req.url.startsWith('/api')) {
      return reply.sendFile('index.html')
    }
    reply.code(404).send({ error: 'Not found' })
  })

  await fastify.listen({ port: PORT, host: '0.0.0.0' })
  console.log(`JobPilot web server running at http://0.0.0.0:${PORT}`)

  // Attach WebSocket server to Fastify's underlying http.Server
  const wss = new WebSocketServer({ server: fastify.server, path: '/ws' })
  const clients = new Set<WebSocket>()

  wss.on('connection', (ws: WebSocket) => {
    clients.add(ws)
    ws.on('close', () => clients.delete(ws))
    ws.on('error', () => clients.delete(ws))
  })

  setClients(clients)
  console.log('WebSocket server ready')
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
