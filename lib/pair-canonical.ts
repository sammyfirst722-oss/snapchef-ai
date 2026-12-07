import fs from 'node:fs'
import path from 'node:path'
import { INGREDIENT_PAIRS, IngredientPair } from './ingredient-pairs-data'

/**
 * Hundreds of "recipes with X and Y" pages list exactly the same recipes as
 * another pair page (e.g. every recipe with lime and onion also has bell
 * pepper and chicken). Google saw those as duplicates with no canonical.
 *
 * For each set of identical pages we pick one main page and point the others'
 * canonical at it. A page with its own written guide always keeps its own
 * canonical, because its content is unique.
 */

function readGuidedSlugs(): Set<string> {
  try {
    const dir = path.join(process.cwd(), 'data', 'ingredient-guides')
    return new Set(
      fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -'.json'.length).toLowerCase())
    )
  } catch {
    return new Set()
  }
}

export function buildPairCanonicals(
  pairs: Pick<IngredientPair, 'slug' | 'recipeIds'>[],
  guided: Set<string>
): Map<string, string> {
  const groups = new Map<string, string[]>()
  for (const p of pairs) {
    const key = [...p.recipeIds].sort().join(',')
    const list = groups.get(key)
    if (list) list.push(p.slug)
    else groups.set(key, [p.slug])
  }

  const canonical = new Map<string, string>()
  for (const slugs of groups.values()) {
    const sorted = [...slugs].sort()
    const main = sorted.find((s) => guided.has(s)) ?? sorted[0]
    for (const s of slugs) canonical.set(s, guided.has(s) ? s : main)
  }
  return canonical
}

let cache: Map<string, string> | null = null
function canonicals(): Map<string, string> {
  if (!cache) cache = buildPairCanonicals(INGREDIENT_PAIRS, readGuidedSlugs())
  return cache
}

/** Slug of the page that should be canonical for this pair page. */
export function canonicalPairSlug(slug: string): string {
  return canonicals().get(slug) ?? slug
}

/** True when this pair page is its own canonical (and belongs in the sitemap). */
export function isMainPair(slug: string): boolean {
  return canonicalPairSlug(slug) === slug
}
