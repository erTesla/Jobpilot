import type { FastifyInstance } from 'fastify'
import { getStore } from '../store'
import { parsePDF } from '../resume'

export default async function resumeRoutes(fastify: FastifyInstance) {
  fastify.get('/resume', async () => {
    const store = getStore()
    return { text: (store.get('resume.text') as string) || '' }
  })

  fastify.post<{ Body: { text: string } }>('/resume', async (req) => {
    const { text } = req.body
    getStore().set('resume.text', text)
    return { ok: true }
  })

  fastify.post('/resume/upload', async (req) => {
    const data = await req.file()
    if (!data) {
      return { success: false, error: 'No file received' }
    }

    const chunks: Buffer[] = []
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer)
    }
    const buffer = Buffer.concat(chunks)

    const result = await parsePDF(buffer)
    if (result.success && result.text) {
      getStore().set('resume.text', result.text)
    }
    return result
  })
}
