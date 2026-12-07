import { RECIPES_DATA, Recipe } from './recipes-data'

/**
 * Many recipes are variations of one base dish and share a title
 * (e.g. 12 "Golden Garlic Butter Herb Chicken Breast" sheet pan bakes that
 * differ only in their vegetables). Identical titles and headings make Google
 * treat those pages as duplicates and pick one canonical for all of them.
 *
 * displayTitle() gives every recipe a unique, human title by naming the
 * ingredients that set it apart from the others in its group:
 *   "Golden Garlic Butter Herb Chicken Breast with Crisp Broccoli Florets"
 */

/** Base dish name: drops a trailing "(Cooking Method)" suffix. */
export function baseTitle(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*$/, '').trim() || title.trim()
}

const norm = (s: string) => s.trim().toLowerCase()

function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const it of items) {
    const k = key(it)
    const list = m.get(k)
    if (list) list.push(it)
    else m.set(k, [it])
  }
  return m
}

/** Ingredients of r, in recipe order, that not every recipe in `group` has. */
function distinctItems(r: Recipe, group: Recipe[]): string[] {
  const counts = new Map<string, number>()
  for (const g of group) {
    for (const item of new Set(g.ingredients.map((i) => norm(i.item)))) {
      counts.set(item, (counts.get(item) ?? 0) + 1)
    }
  }
  const seen = new Set<string>()
  const items: string[] = []
  for (const i of r.ingredients) {
    const k = norm(i.item)
    if (counts.get(k) === group.length || seen.has(k)) continue
    seen.add(k)
    items.push(i.item.trim())
  }
  return items
}

function withItems(base: string, items: string[]): string {
  if (items.length === 0) return base
  const list = items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} & ${items[items.length - 1]}`
  return `${base} with ${list}`
}

function buildDisplayTitles(recipes: Recipe[]): Map<string, string> {
  const out = new Map<string, string>()

  for (const group of groupBy(recipes, (r) => norm(baseTitle(r.title))).values()) {
    if (group.length === 1) {
      out.set(group[0].id, baseTitle(group[0].title))
      continue
    }

    // Recipes with the exact same full title differ by their ingredients:
    // name as few of the ingredients that set each one apart as needed.
    const titles = new Map<string, string>()
    for (const sub of groupBy(group, (r) => norm(r.title)).values()) {
      const pool = sub.length > 1 ? sub : group
      let picked: string[] = []
      for (let k = 1; k <= 3; k++) {
        picked = sub.map((r) => withItems(baseTitle(r.title), distinctItems(r, pool).slice(0, k)))
        if (new Set(picked.map(norm)).size === picked.length) break
      }
      sub.forEach((r, i) => titles.set(r.id, picked[i]))
    }

    // Same name across different cooking methods: add the method.
    const clash = groupBy(group, (r) => norm(titles.get(r.id)!))
    for (const list of clash.values()) {
      if (list.length < 2) continue
      for (const r of list) {
        const method = r.title.match(/\(([^)]*)\)\s*$/)?.[1]
        if (method) titles.set(r.id, `${titles.get(r.id)} (${method})`)
      }
    }

    // Anything still clashing gets a number so every page stays unique.
    const taken = new Set<string>()
    for (const r of group) {
      const start = titles.get(r.id)!
      let t = start
      let n = 2
      while (taken.has(norm(t))) t = `${start} No. ${n++}`
      taken.add(norm(t))
      out.set(r.id, t)
    }
  }
  return out
}

const DISPLAY_TITLES = buildDisplayTitles(RECIPES_DATA)

/** Unique, human-readable title for a recipe (falls back to its base title). */
export function displayTitle(recipe: Pick<Recipe, 'id' | 'title'>): string {
  return DISPLAY_TITLES.get(recipe.id) ?? baseTitle(recipe.title)
}

export const __test = { buildDisplayTitles }
