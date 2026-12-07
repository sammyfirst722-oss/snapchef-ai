import { describe, expect, it } from 'vitest'
import { RECIPES_DATA } from '@/lib/recipes-data'
import { INGREDIENT_PAIRS } from '@/lib/ingredient-pairs-data'
import { displayTitle, baseTitle } from '@/lib/recipe-titles'
import { buildPairCanonicals, canonicalPairSlug, isMainPair } from '@/lib/pair-canonical'

describe('recipe display titles', () => {
  it('gives every recipe a unique title', () => {
    const titles = RECIPES_DATA.map((r) => displayTitle(r).toLowerCase())
    expect(new Set(titles).size).toBe(RECIPES_DATA.length)
  })

  it('keeps one-of-a-kind titles unchanged apart from the method suffix', () => {
    const counts = new Map<string, number>()
    for (const r of RECIPES_DATA) {
      const k = baseTitle(r.title).toLowerCase()
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    for (const r of RECIPES_DATA) {
      if (counts.get(baseTitle(r.title).toLowerCase()) === 1) {
        expect(displayTitle(r)).toBe(baseTitle(r.title))
      }
    }
  })

  it('names the ingredient that sets look-alike recipes apart', () => {
    const a = RECIPES_DATA.find((r) => r.id === 'rec-521')!
    const b = RECIPES_DATA.find((r) => r.id === 'rec-581')!
    expect(a.title).toBe(b.title)
    expect(displayTitle(a)).not.toBe(displayTitle(b))
    expect(displayTitle(a)).toContain(' with ')
  })
})

describe('pair page canonicals', () => {
  it('points look-alike pages at one main page with the same recipes', () => {
    const map = buildPairCanonicals(
      [
        { slug: 'b-and-c', recipeIds: ['r2', 'r1'] },
        { slug: 'a-and-d', recipeIds: ['r1', 'r2'] },
        { slug: 'e-and-f', recipeIds: ['r3'] },
      ],
      new Set()
    )
    expect(map.get('b-and-c')).toBe('a-and-d')
    expect(map.get('a-and-d')).toBe('a-and-d')
    expect(map.get('e-and-f')).toBe('e-and-f')
  })

  it('keeps pages with their own guide self-canonical and prefers them as main', () => {
    const map = buildPairCanonicals(
      [
        { slug: 'a-and-b', recipeIds: ['r1'] },
        { slug: 'z-and-y', recipeIds: ['r1'] },
        { slug: 'm-and-n', recipeIds: ['r1'] },
      ],
      new Set(['z-and-y'])
    )
    expect(map.get('a-and-b')).toBe('z-and-y')
    expect(map.get('m-and-n')).toBe('z-and-y')
    expect(map.get('z-and-y')).toBe('z-and-y')
  })

  it('every canonical target is a real main page with identical recipes', () => {
    const bySlug = new Map(INGREDIENT_PAIRS.map((p) => [p.slug, p]))
    for (const p of INGREDIENT_PAIRS) {
      const target = canonicalPairSlug(p.slug)
      expect(isMainPair(target)).toBe(true)
      const t = bySlug.get(target)!
      expect([...t.recipeIds].sort()).toEqual([...p.recipeIds].sort())
    }
  })
})
