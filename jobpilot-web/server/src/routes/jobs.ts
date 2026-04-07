import type { FastifyInstance } from 'fastify'
import { getJobs, updateJobStatus } from '../db'
import { runScraper } from '../scraper'

export default async function jobsRoutes(fastify: FastifyInstance) {
  fastify.get('/jobs', async (req) => {
    const q = req.query as Record<string, string>
    return getJobs({
      keyword: q.keyword,
      status: q.status,
      platform: q.platform,
      minScore: q.minScore ? Number(q.minScore) : undefined,
      maxScore: q.maxScore ? Number(q.maxScore) : undefined,
    })
  })

  fastify.post('/jobs/scrape', async () => {
    // Run in background — client receives live updates via WebSocket
    runScraper().catch(console.error)
    return { started: true }
  })

  fastify.patch<{ Params: { id: string }; Body: { status: string } }>(
    '/jobs/:id/status',
    async (req) => {
      const id = parseInt(req.params.id, 10)
      const { status } = req.body
      updateJobStatus(id, status)
      return { ok: true }
    }
  )
}
