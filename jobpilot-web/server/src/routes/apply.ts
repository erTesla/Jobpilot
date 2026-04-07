import type { FastifyInstance } from 'fastify'
import { startApplying, requestStop, submitTwoFA, isRunning } from '../applier'

export default async function applyRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: { jobIds: number[] } }>('/apply/start', async (req) => {
    const { jobIds } = req.body
    if (isRunning()) {
      return { success: false, error: 'Already applying' }
    }
    // Fire and forget — client gets updates via WebSocket
    startApplying(jobIds).catch(console.error)
    return { success: true }
  })

  fastify.post('/apply/stop', async () => {
    requestStop()
    return { ok: true }
  })

  fastify.post<{ Body: { code: string } }>('/apply/2fa', async (req) => {
    const { code } = req.body
    const ok = submitTwoFA(code)
    return { ok }
  })
}
