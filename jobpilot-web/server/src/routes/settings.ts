import type { FastifyInstance } from 'fastify'
import { getStore } from '../store'

export default async function settingsRoutes(fastify: FastifyInstance) {
  fastify.get('/settings', async () => {
    return getStore().getAll()
  })

  fastify.post('/settings', async (req) => {
    const { key, value } = req.body as { key: string; value: unknown }
    if (typeof key !== 'string') {
      throw Object.assign(new Error('key must be a string'), { statusCode: 400 })
    }
    getStore().set(key, value)
    return { ok: true }
  })
}
