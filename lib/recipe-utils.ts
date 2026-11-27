export const NUTRITION_ESTIMATES: Record<string, { cal: number; pro: number; carb: number; fat: number }> = {
  Proteins: { cal: 200, pro: 25, carb: 0, fat: 10 },
  Produce: { cal: 30, pro: 1, carb: 6, fat: 0 },
  Dairy: { cal: 100, pro: 6, carb: 4, fat: 8 },
  'Pantry & Grains': { cal: 150, pro: 4, carb: 30, fat: 2 },
  'Spices & Sauces': { cal: 20, pro: 0, carb: 2, fat: 1 },
}

function parseFraction(str: string): number {
  if (str.includes('/')) {
    const parts = str.split('/')
    if (parts.length === 2) {
      return parseInt(parts[0]) / parseInt(parts[1])
    }
  }
  return parseFloat(str)
}

function parseMixed(str: string): number {
  const parts = str.trim().split(' ')
  let total = 0
  for (const p of parts) {
    if (!isNaN(parseFraction(p))) {
      total += parseFraction(p)
    }
  }
  return total || 1
}

function formatAmount(num: number): string {
  if (Math.abs(num - Math.round(num)) < 0.01) return Math.round(num).toString()
  const fractionMap = [
    { v: 0.25, s: '1/4' },
    { v: 0.33, s: '1/3' },
    { v: 0.5, s: '1/2' },
    { v: 0.66, s: '2/3' },
    { v: 0.75, s: '3/4' },
  ]
  const whole = Math.floor(num)
  const rem = num - whole
  for (const f of fractionMap) {
    if (Math.abs(rem - f.v) < 0.05) {
      return whole > 0 ? `${whole} ${f.s}` : f.s
    }
  }
  return num.toFixed(1).replace(/\.0$/, '')
}

export function scaleIngredientAmount(amount: string, multiplier: number): string {
  if (multiplier === 1) return amount
  if (!amount) return amount

  const ignore = ['taste', 'pinch', 'dash', 'garnish', 'some']
  if (ignore.some((w) => amount.toLowerCase().includes(w))) return amount

  // Matches ranges like "2-3", "2 - 3", "1/2 - 1" at the start
  // Order matters: mixed numbers (1 1/2), then fractions (1/2), then decimals/integers (2.5, 3)
  const numPattern = '(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)'
  const rangeRegex = new RegExp(`^${numPattern}\\s*-\\s*${numPattern}`)
  const rangeMatch = amount.match(rangeRegex)
  if (rangeMatch) {
    const val1 = parseMixed(rangeMatch[1]) * multiplier
    const val2 = parseMixed(rangeMatch[2]) * multiplier
    const rest = amount.slice(rangeMatch[0].length)
    return `${formatAmount(val1)}-${formatAmount(val2)}${rest}`
  }

  // Matches patterns like "1 1/2", "1/2", "2.5", "3" at the start
  const regex = new RegExp(`^${numPattern}`)
  const match = amount.match(regex)
  
  if (match) {
    const numPart = match[1]
    const rest = amount.slice(numPart.length)
    const val = parseMixed(numPart) * multiplier
    return `${formatAmount(val)}${rest}`
  }
  
  return amount
}

export function getRecipeNutrition(recipe: { ingredients: { category: string }[]; servings: number }, multiplier: number = 1) {
  let cal = 0,
    pro = 0,
    carb = 0,
    fat = 0
  recipe.ingredients.forEach((ing) => {
    const est = NUTRITION_ESTIMATES[ing.category] || NUTRITION_ESTIMATES['Spices & Sauces']
    cal += est.cal
    pro += est.pro
    carb += est.carb
    fat += est.fat
  })
  
  // Per serving calculation based on estimates
  // Assuming recipe.ingredients represent the total recipe which yields recipe.servings
  const baseMulti = multiplier / recipe.servings
  
  return {
    cal: Math.round(cal * baseMulti),
    pro: Math.round(pro * baseMulti),
    carb: Math.round(carb * baseMulti),
    fat: Math.round(fat * baseMulti),
  }
}

export const DEFAULT_PANTRY_STAPLES = [
  'salt',
  'kosher salt',
  'sea salt',
  'black pepper',
  'pepper',
  'white pepper',
  'cracked pepper',
  'water',
  'ice',
  'cooking oil',
  'olive oil',
  'vegetable oil',
  'canola oil',
  'oil',
  'butter',
  'sugar',
  'brown sugar',
  'garlic powder',
  'onion powder',
  'paprika',
  'oregano',
  'cumin',
  'chili powder',
  'red pepper flakes',
  'cayenne',
  'flour',
  'cornstarch',
  'baking powder',
  'baking soda',
  'soy sauce',
  'vinegar',
]

const INGREDIENT_SYNONYMS: Record<string, string[]> = {
  cheese: ['cheddar', 'mozzarella', 'parmesan', 'swiss', 'provolone', 'feta', 'jack', 'monterey', 'gouda', 'ricotta', 'cheese'],
  pasta: ['spaghetti', 'macaroni', 'penne', 'fettuccine', 'noodle', 'noodles', 'short pasta', 'rigatoni', 'linguine', 'pasta'],
  bread: ['toast', 'tortilla', 'bun', 'bagel', 'pita', 'sourdough', 'roll', 'wrap', 'bread'],
  beef: ['ground beef', 'steak', 'roast beef', 'beef', 'hamburger'],
  chicken: ['chicken breast', 'chicken thighs', 'chicken', 'poultry'],
  rice: ['white rice', 'brown rice', 'jasmine rice', 'basmati', 'rice'],
  milk: ['dairy', 'cream', 'heavy cream', 'half and half', 'milk'],
  onion: ['red onion', 'yellow onion', 'white onion', 'shallot', 'scallion', 'green onion', 'onion', 'onions'],
  tomato: ['tomatoes', 'cherry tomatoes', 'roma tomatoes', 'canned tomatoes', 'tomato'],
  potato: ['potatoes', 'russet', 'sweet potato', 'potato'],
  garlic: ['garlic clove', 'clove garlic', 'minced garlic', 'garlic'],
  eggs: ['egg', 'eggs', 'egg white', 'egg yolk'],
}

export function isPantryStaple(itemOrKey: string): boolean {
  if (!itemOrKey) return false
  const lower = itemOrKey.toLowerCase().trim()
  return DEFAULT_PANTRY_STAPLES.some(
    (staple) => lower === staple || lower.includes(staple) || staple.includes(lower)
  )
}

function stemWord(w: string): string {
  return w.toLowerCase().trim().replace(/ies$/, 'y').replace(/es$/, '').replace(/s$/, '')
}

function doesIngredientMatch(ingKey: string, ingItem: string, fridgeItem: string): boolean {
  const f = fridgeItem.toLowerCase().trim()
  const fStem = stemWord(f)
  const k = ingKey.toLowerCase().trim()
  const kStem = stemWord(k)
  const item = ingItem.toLowerCase().trim()
  const itemStem = stemWord(item)

  // Direct stem or substring match
  if (k && (k.includes(f) || f.includes(k) || kStem === fStem || kStem.includes(fStem) || fStem.includes(kStem))) {
    return true
  }
  if (item && (item.includes(f) || f.includes(item) || itemStem === fStem || itemStem.includes(fStem) || fStem.includes(itemStem))) {
    return true
  }

  // Synonym matching (e.g. user has "cheese" and recipe requires "cheddar")
  for (const [group, members] of Object.entries(INGREDIENT_SYNONYMS)) {
    const fridgeMatchesGroup = fStem === group || f.includes(group) || members.some((m) => f.includes(m) || m.includes(f))
    if (fridgeMatchesGroup) {
      const recipeMatchesGroup = kStem === group || k.includes(group) || item.includes(group) || members.some((m) => k.includes(m) || item.includes(m))
      if (recipeMatchesGroup) return true
    }
  }

  return false
}

export interface RecipeMatchResult {
  matchedCount: number
  totalRequired: number
  nonStapleRequired: number
  nonStapleMatched: number
  stapleCount: number
  matchScore: number
  isCompleteMatch: boolean
  isAlmostMatch: boolean
  matchedIngredients: string[]
  missingIngredients: string[]
}

export function calculateRecipeMatch(
  ingredients: Array<{ item: string; standardKey: string }>,
  fridgeItems: string[],
  assumeStaples: boolean = true
): RecipeMatchResult {
  if (!ingredients || ingredients.length === 0) {
    return {
      matchedCount: 0,
      totalRequired: 0,
      nonStapleRequired: 0,
      nonStapleMatched: 0,
      stapleCount: 0,
      matchScore: 0,
      isCompleteMatch: false,
      isAlmostMatch: false,
      matchedIngredients: [],
      missingIngredients: [],
    }
  }

  let matchedCount = 0
  let stapleCount = 0
  let nonStapleRequired = 0
  let nonStapleMatched = 0
  const matchedIngredients: string[] = []
  const missingIngredients: string[] = []

  ingredients.forEach((ing) => {
    const k = ing.standardKey || ''
    const itemName = ing.item || ''
    const isMatched = fridgeItems.some((f) => doesIngredientMatch(k, itemName, f))
    const isStaple = isPantryStaple(k) || isPantryStaple(itemName)

    if (isMatched) {
      matchedCount++
      matchedIngredients.push(ing.item)
      if (!isStaple) {
        nonStapleRequired++
        nonStapleMatched++
      }
    } else if (assumeStaples && isStaple) {
      stapleCount++
      // Assumed pantry staple - salt, pepper, oil etc. are optional / assumed available
    } else {
      missingIngredients.push(ing.item)
      if (!isStaple) {
        nonStapleRequired++
      }
    }
  })

  const totalRequired = ingredients.length
  const effectiveRequired = nonStapleRequired > 0 ? nonStapleRequired : totalRequired
  const effectiveMatched = nonStapleRequired > 0 ? nonStapleMatched : matchedCount

  // Complete match if all key ingredients are matched (with staples optional)
  const isCompleteMatch = fridgeItems.length > 0 && (
    (effectiveRequired > 0 && effectiveMatched === effectiveRequired) ||
    (totalRequired <= 4 && effectiveRequired - effectiveMatched <= 0)
  )

  const isAlmostMatch =
    fridgeItems.length > 0 && !isCompleteMatch && (effectiveRequired - effectiveMatched === 1)

  const matchScore =
    fridgeItems.length > 0
      ? (matchedCount + (assumeStaples ? stapleCount * 0.75 : 0)) / totalRequired
      : 0

  return {
    matchedCount,
    totalRequired,
    nonStapleRequired,
    nonStapleMatched,
    stapleCount,
    matchScore,
    isCompleteMatch,
    isAlmostMatch,
    matchedIngredients,
    missingIngredients,
  }
}

