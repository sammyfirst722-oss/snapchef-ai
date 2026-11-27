/**
 * SnapChef AI - OpenRouter Service Layer
 * 
 * Provides unified, resilient AI completion for both text recipe generation
 * and multimodal camera fridge scanning with three fallback tiers:
 *   Tier 1: openrouter/auto (free, primary for recipes) / stealth/space-bunny-alpha (free, primary for vision)
 *   Tier 2: openai/gpt-4o-mini (paid, backup for both)
 *   Tier 3: Local hardcoded generator / smart detector (last resort, 100% offline reliable)
 */

export const OPENROUTER_FREE_RECIPE_MODEL = 'openrouter/free'
export const OPENROUTER_FREE_VISION_MODEL = 'nvidia/nemotron-3.5-super-vl:free'
export const OPENROUTER_PAID_BACKUP_MODEL = 'openai/gpt-4o-mini'

// Fast mode (default ON): the paid model answers first, so scans and recipes take seconds instead of
// waiting on slow free models. The free models become the backup. Set SNAPCHEF_FAST_MODE=0 in Vercel
// (and redeploy) to go back to free-first.
const FAST_MODE = process.env.SNAPCHEF_FAST_MODE !== '0'

// Semantic aliases
export const OPENROUTER_RECIPE_PRIMARY_MODEL = FAST_MODE ? OPENROUTER_PAID_BACKUP_MODEL : OPENROUTER_FREE_RECIPE_MODEL
export const OPENROUTER_VISION_PRIMARY_MODEL = FAST_MODE ? OPENROUTER_PAID_BACKUP_MODEL : OPENROUTER_FREE_VISION_MODEL
export const OPENROUTER_BACKUP_MODEL = FAST_MODE ? OPENROUTER_FREE_VISION_MODEL : OPENROUTER_PAID_BACKUP_MODEL // vision backup
export const OPENROUTER_RECIPE_FALLBACK_MODEL = FAST_MODE ? OPENROUTER_FREE_RECIPE_MODEL : OPENROUTER_PAID_BACKUP_MODEL // text backup

// Legacy aliases for backward compatibility
export const OPENROUTER_PRIMARY_MODEL = OPENROUTER_RECIPE_PRIMARY_MODEL
export const OPENROUTER_RECIPE_BACKUP_MODEL = OPENROUTER_PAID_BACKUP_MODEL
export const OPENROUTER_VISION_BACKUP_MODEL = OPENROUTER_PAID_BACKUP_MODEL

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions'
const SITE_URL = 'https://snapchef-ai-sammy.vercel.app'
const SITE_TITLE = 'SnapChef AI'
const DEFAULT_TIMEOUT_MS = 30000

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>
}

export interface CallOpenRouterOptions {
  model: string
  messages: OpenRouterMessage[]
  maxTokens?: number
  temperature?: number
  apiKey?: string
}

/**
 * Retrieves and sanitizes the OpenRouter API key from environment
 */
export function getOpenRouterApiKey(): string | null {
  const rawKey = process.env.OPENROUTER_API_KEY
  if (!rawKey) return null
  const cleaned = rawKey.replace(/^["']|["']$/g, '').trim()
  return cleaned || null
}

/**
 * Robust JSON extractor that strips markdown fences and extracts object/array structures
 */
export function extractJsonFromText<T = unknown>(rawText: string | null | undefined): T | null {
  if (!rawText || typeof rawText !== 'string') return null

  // Strip markdown code fences
  const clean = rawText
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim()

  // 1. Try direct parse first
  try {
    return JSON.parse(clean) as T
  } catch {
    // Continue to substring boundary scanning
  }

  // 2. Find outermost brackets or braces
  const firstBrace = clean.indexOf('{')
  const lastBrace = clean.lastIndexOf('}')
  const firstBracket = clean.indexOf('[')
  const lastBracket = clean.lastIndexOf(']')

  // Decide if this is likely an array or an object
  const hasValidBraces = firstBrace !== -1 && lastBrace > firstBrace
  const hasValidBrackets = firstBracket !== -1 && lastBracket > firstBracket

  if (hasValidBrackets && (!hasValidBraces || firstBracket < firstBrace)) {
    try {
      const arraySubstring = clean.substring(firstBracket, lastBracket + 1)
      return JSON.parse(arraySubstring) as T
    } catch {
      // Fall through to object attempt
    }
  }

  if (hasValidBraces) {
    try {
      const objectSubstring = clean.substring(firstBrace, lastBrace + 1)
      return JSON.parse(objectSubstring) as T
    } catch {
      // Failed to parse
    }
  }

  return null
}

/**
 * Execute chat completion via OpenRouter API with abort timeout
 */
export async function callOpenRouterChat({
  model,
  messages,
  maxTokens = 600,
  temperature = 0.4,
  apiKey,
}: CallOpenRouterOptions): Promise<{ content: string; modelUsed: string } | null> {
  const resolvedKey = apiKey || getOpenRouterApiKey()
  if (!resolvedKey) {
    return null
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
  const startedAt = Date.now()

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resolvedKey}`,
        'HTTP-Referer': SITE_URL,
        'X-Title': SITE_TITLE,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '')
      console.warn(`OpenRouter HTTP ${response.status} (${model}):`, errorBody.slice(0, 200))
      return null
    }

    const data = await response.json()
    const choice = data?.choices?.[0]
    const content = choice?.message?.content

    if (!content || typeof content !== 'string') {
      console.warn(`OpenRouter returned empty or null content for model ${model}`)
      return null
    }

    // Timing only (no prompts, no keys) so real speed shows up in Vercel logs.
    console.info(`[ai-timing] ${model} ${Date.now() - startedAt}ms`)
    return {
      content: content.trim(),
      modelUsed: data?.model || model,
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.warn(`OpenRouter request timed out after ${DEFAULT_TIMEOUT_MS}ms for model ${model}`)
    } else {
      console.warn(`OpenRouter request error for model ${model}:`, err instanceof Error ? err.message : err)
    }
    return null
  } finally {
    clearTimeout(timeoutId)
  }
}
