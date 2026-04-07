import type { FastifyInstance } from 'fastify'
import { getStats, getRecentApplications } from '../db'

export default async function statsRoutes(fastify: FastifyInstance) {
  fastify.get('/stats', async () => {
    return getStats()
  })

  fastify.get('/stats/recent', async () => {
    return getRecentApplications()
  })
}
