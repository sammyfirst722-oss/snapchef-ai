import { describe, it, expect, vi, afterEach } from 'vitest'

async function load(fast: string | undefined) {
  vi.resetModules()
  if (fast === undefined) delete process.env.SNAPCHEF_FAST_MODE
  else process.env.SNAPCHEF_FAST_MODE = fast
  return import('@/lib/openrouter')
}

describe('model order (fast mode)', () => {
  afterEach(() => {
    process.env.SNAPCHEF_FAST_MODE = '0'
  })

  it('is ON by default: paid model first, free models as backup', async () => {
    const m = await load(undefined)
    expect(m.OPENROUTER_RECIPE_PRIMARY_MODEL).toBe('openai/gpt-4o-mini')
    expect(m.OPENROUTER_VISION_PRIMARY_MODEL).toBe('openai/gpt-4o-mini')
    expect(m.OPENROUTER_BACKUP_MODEL).toBe('nvidia/nemotron-3.5-super-vl:free')
    expect(m.OPENROUTER_RECIPE_FALLBACK_MODEL).toBe('openrouter/free')
  })

  it('SNAPCHEF_FAST_MODE=0 restores free-first', async () => {
    const m = await load('0')
    expect(m.OPENROUTER_RECIPE_PRIMARY_MODEL).toBe('openrouter/free')
    expect(m.OPENROUTER_VISION_PRIMARY_MODEL).toBe('nvidia/nemotron-3.5-super-vl:free')
    expect(m.OPENROUTER_BACKUP_MODEL).toBe('openai/gpt-4o-mini')
    expect(m.OPENROUTER_RECIPE_FALLBACK_MODEL).toBe('openai/gpt-4o-mini')
  })
})
