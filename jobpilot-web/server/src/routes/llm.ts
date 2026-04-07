import type { FastifyInstance } from 'fastify'
import { testLLMConnection } from '../llm'

export default async function llmRoutes(fastify: FastifyInstance) {
  fastify.post('/llm/test', async () => {
    return testLLMConnection()
  })
}
