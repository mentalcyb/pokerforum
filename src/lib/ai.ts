// One place for AI calls (OpenRouter). Server-only.
//
// Models get retired (google/gemini-2.5-flash stopped on 1 Dec 2026 and the news stopped with
// it), so every call has a list of models: when one is gone, the next one is used and the
// failure is logged instead of breaking the feature.

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

/** Preferred models, cheapest good one first. An env variable can put another model in front. */
export const DEFAULT_MODELS = ['google/gemini-3.8-flash', 'google/gemini-3.7-flash', 'openrouter/auto']

export function modelList(override?: string | null): string[] {
  const first = override?.trim()
  return first ? [first, ...DEFAULT_MODELS.filter(m => m !== first)] : DEFAULT_MODELS
}

/** OpenRouter says the model itself is unusable (retired, unknown, no provider) → try the next one. */
function modelGone(status: number, body: string): boolean {
  return status === 404 || ((status === 400 || status === 422) && /model|endpoint|provider/i.test(body))
}

export async function chatCompletion(opts: {
  messages: ChatMessage[]
  models: string[]
  title: string
  timeoutMs: number
  temperature?: number
  json?: boolean
}): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY?.trim()
  if (!key) throw new Error('OPENROUTER_API_KEY is not set')
  const deadline = Date.now() + opts.timeoutMs
  let lastError = 'no model available'
  for (const model of opts.models) {
    const left = deadline - Date.now()
    if (left < 2000) break
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://pokerforum.ge',
        'X-Title': opts.title,
      },
      body: JSON.stringify({
        model,
        temperature: opts.temperature ?? 0.3,
        // these are short writing tasks: keep the model's hidden "thinking" small (cost, speed)
        reasoning: { effort: 'low' },
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
        messages: opts.messages,
      }),
      signal: AbortSignal.timeout(left),
    })
    const text = await res.text()
    if (res.ok) {
      const content = JSON.parse(text).choices?.[0]?.message?.content
      if (typeof content === 'string' && content.trim()) return content
      lastError = `${model}: empty reply`
      continue
    }
    lastError = `OpenRouter ${res.status} (${model}): ${text.slice(0, 300)}`
    if (!modelGone(res.status, text)) throw new Error(lastError)
    console.warn('[ai] model unavailable, trying the next one:', lastError)
  }
  throw new Error(lastError)
}
