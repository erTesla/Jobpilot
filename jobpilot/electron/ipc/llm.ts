import { ipcMain, BrowserWindow } from 'electron'
import axios from 'axios'
import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { getStore } from './settings'
import log from 'electron-log'

async function ollamaComplete(prompt: string): Promise<string> {
  const store = getStore()
  const baseUrl = store.get('llm.ollama.baseUrl') as string
  const model = store.get('llm.ollama.model') as string

  const response = await axios.post(
    `${baseUrl}/api/generate`,
    { model, prompt, stream: false },
    { timeout: 120000 }
  )
  return response.data.response as string
}

async function claudeComplete(prompt: string): Promise<string> {
  const store = getStore()
  const apiKey = store.get('llm.claude.apiKey') as string
  const model = store.get('llm.claude.model') as string

  const client = new Anthropic({ apiKey })
  const message = await client.messages.create({
    model,
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  })
  const block = message.content[0]
  if (block.type === 'text') return block.text
  throw new Error('Unexpected response type from Claude')
}

async function openaiComplete(prompt: string): Promise<string> {
  const store = getStore()
  const apiKey = store.get('llm.openai.apiKey') as string
  const model = store.get('llm.openai.model') as string

  const client = new OpenAI({ apiKey })
  const completion = await client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 2048,
  })
  return completion.choices[0].message.content ?? ''
}

async function deepseekComplete(prompt: string): Promise<string> {
  const store = getStore()
  const apiKey = store.get('llm.deepseek.apiKey') as string
  const model = store.get('llm.deepseek.model') as string

  const client = new OpenAI({
    apiKey,
    baseURL: 'https://api.deepseek.com',
  })
  const completion = await client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 2048,
  })
  return completion.choices[0].message.content ?? ''
}

async function geminiComplete(prompt: string): Promise<string> {
  const store = getStore()
  const apiKey = store.get('llm.gemini.apiKey') as string
  const model = store.get('llm.gemini.model') as string

  const genAI = new GoogleGenerativeAI(apiKey)
  const genModel = genAI.getGenerativeModel({ model })
  const result = await genModel.generateContent(prompt)
  return result.response.text()
}

export async function complete(prompt: string): Promise<string> {
  const store = getStore()
  const provider = store.get('llm.provider') as string

  log.info(`LLM call via provider: ${provider}`)

  if (provider === 'ollama') return ollamaComplete(prompt)
  if (provider === 'claude') return claudeComplete(prompt)
  if (provider === 'openai') return openaiComplete(prompt)
  if (provider === 'gemini') return geminiComplete(prompt)
  if (provider === 'deepseek') return deepseekComplete(prompt)

  throw new Error(`Unknown LLM provider: ${provider}`)
}

export interface MatchResult {
  score: number
  matched_skills: string[]
  missing_skills: string[]
  reasoning: string
}

export async function scoreJobMatch(
  resumeText: string,
  jobDescription: string
): Promise<MatchResult> {
  const prompt = `You are a job matching assistant. Given a resume and a job description, score how well the candidate matches.
Return ONLY valid JSON, no markdown:
{"score": 0.0-1.0, "matched_skills": ["skill1"], "missing_skills": ["skill2"], "reasoning": "one sentence"}

Resume:
${resumeText.slice(0, 3000)}

Job Description:
${jobDescription.slice(0, 2000)}`

  const response = await complete(prompt)

  // Try direct parse first
  try {
    return JSON.parse(response) as MatchResult
  } catch {
    // Extract JSON from response
    const match = response.match(/\{[\s\S]*?\}/)
    if (match) {
      return JSON.parse(match[0]) as MatchResult
    }
    throw new Error('Could not parse LLM match response as JSON')
  }
}

export async function generateCoverLetter(
  resumeText: string,
  title: string,
  company: string,
  jobDescription: string
): Promise<string> {
  const prompt = `Write a professional cover letter for this job application. 3 short paragraphs. Plain text only, no markdown, no placeholders.
Paragraph 1: Why I'm interested in this specific role and company.
Paragraph 2: My most relevant experience and skills from my resume.
Paragraph 3: Call to action.

Candidate resume:
${resumeText.slice(0, 3000)}

Job title: ${title}
Company: ${company}
Job description:
${jobDescription.slice(0, 1500)}`

  return complete(prompt)
}

export function registerLLMHandlers(_getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('llm:test', async () => {
    const store = getStore()
    const provider = store.get('llm.provider') as string
    const startMs = Date.now()

    const ok = (message: string, request: object, response: object) => ({
      success: true, message, provider,
      latencyMs: Date.now() - startMs,
      request, response,
    })
    const fail = (message: string, request?: object) => ({
      success: false, message, provider,
      latencyMs: Date.now() - startMs,
      request: request ?? {},
      response: {},
    })

    try {
      if (provider === 'ollama') {
        const baseUrl = store.get('llm.ollama.baseUrl') as string
        const model = store.get('llm.ollama.model') as string
        const reqInfo = { method: 'GET', url: `${baseUrl}/api/tags` }
        const response = await axios.get(`${baseUrl}/api/tags`, { timeout: 8000 })
        const models = (response.data.models as Array<{ name: string }> | undefined)
          ?.map(m => m.name) ?? []
        const hasModel = models.includes(model)
        return ok(
          hasModel ? `Connected — model "${model}" is available` : `Connected — model "${model}" NOT found (available: ${models.join(', ') || 'none'})`,
          reqInfo,
          { status: response.status, models }
        )
      }

      if (provider === 'claude') {
        const apiKey = store.get('llm.claude.apiKey') as string
        const model = store.get('llm.claude.model') as string
        if (!apiKey) return fail('API key is not set')
        const reqInfo = { method: 'POST', url: 'https://api.anthropic.com/v1/messages', model, max_tokens: 10, message: 'Say "ok"' }
        const client = new Anthropic({ apiKey })
        const msg = await client.messages.create({
          model,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Say "ok"' }],
        })
        const reply = msg.content[0].type === 'text' ? msg.content[0].text : '(non-text)'
        return ok('API key valid — model responded', reqInfo, {
          id: msg.id, model: msg.model,
          usage: msg.usage, reply,
        })
      }

      if (provider === 'openai') {
        const apiKey = store.get('llm.openai.apiKey') as string
        const model = store.get('llm.openai.model') as string
        if (!apiKey) return fail('API key is not set')
        const reqInfo = { method: 'GET', url: 'https://api.openai.com/v1/models' }
        const client = new OpenAI({ apiKey })
        const list = await client.models.list()
        const ids = list.data.map(m => m.id).filter(id => id.startsWith('gpt'))
        const hasModel = ids.includes(model)
        return ok(
          hasModel ? `API key valid — model "${model}" is available` : `API key valid — model "${model}" not in list`,
          reqInfo,
          { modelCount: list.data.length, gptModels: ids.slice(0, 8) }
        )
      }

      if (provider === 'gemini') {
        const apiKey = store.get('llm.gemini.apiKey') as string
        const modelName = store.get('llm.gemini.model') as string
        if (!apiKey) return fail('API key is not set')
        const reqInfo = { method: 'POST', url: `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`, prompt: 'Say "ok"' }
        const genAI = new GoogleGenerativeAI(apiKey)
        const genModel = genAI.getGenerativeModel({ model: modelName })
        const result = await genModel.generateContent('Say "ok"')
        const reply = result.response.text()
        return ok('API key valid — model responded', reqInfo, { model: modelName, reply })
      }

      if (provider === 'deepseek') {
        const apiKey = store.get('llm.deepseek.apiKey') as string
        const model = store.get('llm.deepseek.model') as string
        if (!apiKey) return fail('API key is not set')
        const reqInfo = { method: 'POST', url: 'https://api.deepseek.com/chat/completions', model, message: 'Say "ok"' }
        const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com' })
        const completion = await client.chat.completions.create({
          model,
          messages: [{ role: 'user', content: 'Say "ok"' }],
          max_tokens: 10,
        })
        const reply = completion.choices[0].message.content
        return ok('API key valid — model responded', reqInfo, {
          model: completion.model,
          usage: completion.usage,
          reply,
        })
      }

      return fail(`Unknown provider: ${provider}`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return fail(message)
    }
  })
}
