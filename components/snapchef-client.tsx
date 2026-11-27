'use client'

import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { RECIPES_DATA, Recipe, INGREDIENT_CATEGORY_COLORS } from '@/lib/recipes-data'
import { THREE_INGREDIENT_RECIPES } from '@/lib/three-ingredient-recipes'

const ALL_RECIPES: Recipe[] = [...THREE_INGREDIENT_RECIPES, ...RECIPES_DATA]
import {
  getFavoriteRecipeIds,
  toggleFavoriteRecipe,
  getLikedRecipeIds,
  toggleLikeRecipe,
} from '@/lib/recipes-store'
import {
  getFridgeItems,
  toggleFridgeItem,
  clearFridgeItems,
  addFridgeItems,
  isUserPro,
  setUserPro,
} from '@/lib/fridge-store'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  BookOpen,
  Camera,
  ChefHat,
  Search,
  Clock,
  Users,
  Flame,
  Plus,
  X,
  Check,
  Star,
  Heart,
  Copy,
  Zap,
  Moon,
  Sun,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  ArrowRight,
  Refrigerator,
} from 'lucide-react'
import { CameraScanner } from '@/components/camera-scanner'
import { AiLeftoverGenerator } from '@/components/ai-leftover-generator'
import { ProUpgradeModal } from '@/components/pro-upgrade-modal'
import { MobileNav } from '@/components/mobile-nav'
import { GroceryAffiliate } from '@/components/grocery-affiliate'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { scaleIngredientAmount, getRecipeNutrition, calculateRecipeMatch } from '@/lib/recipe-utils'
import { CookMode } from '@/components/cook-mode'
import { speechManager, SPEECH_RATES, SpeechRate } from '@/lib/speech-utils'
import {
  Language,
  translateIngredientName,
  translateInstructionStep,
} from '@/lib/translations/spanish'

const storeEvents = ['storage', 'snapchef_fridge_changed', 'pb_recipe_favorites_changed', 'pb_recipe_likes_changed', 'snapchef_pro_changed']
const subscribeStores = (callback: () => void) => {
  storeEvents.forEach((event) => window.addEventListener(event, callback))
  return () => storeEvents.forEach((event) => window.removeEventListener(event, callback))
}
const readStores = () => JSON.stringify([getFridgeItems(), getFavoriteRecipeIds(), getLikedRecipeIds(), isUserPro()])
const readServerStores = () => '[[],[],[],false]'
const subscribeMount = () => () => {}
const readMounted = () => true
const readServerMounted = () => false

const QUICK_STAPLES = [
  { name: 'Eggs', key: 'egg', icon: '🥚' },
  { name: 'Chicken', key: 'chicken', icon: '🍗' },
  { name: 'Cheese', key: 'cheese', icon: '🧀' },
  { name: 'Garlic', key: 'garlic', icon: '🧄' },
  { name: 'Butter', key: 'butter', icon: '🧈' },
  { name: 'Bread', key: 'bread', icon: '🍞' },
  { name: 'Potato', key: 'potato', icon: '🥔' },
  { name: 'Pasta', key: 'pasta', icon: '🍝' },
  { name: 'Rice', key: 'rice', icon: '🍚' },
  { name: 'Ground Beef', key: 'ground beef', icon: '🥩' },
  { name: 'Bacon', key: 'bacon', icon: '🥓' },
  { name: 'Tomato', key: 'tomato', icon: '🍅' },
  { name: 'Spinach', key: 'spinach', icon: '🥬' },
  { name: 'Onion', key: 'onion', icon: '🧅' },
  { name: 'Milk', key: 'milk', icon: '🥛' },
]

const MEAL_CATEGORIES = [
  'All Meals',
  '3-Ingredient',
  'Favorites',
  '15-Min Meals',
  'Dinner',
  'Breakfast',
  'Pasta',
  'One-Pot',
  'Soups & Salads',
  'Snacks & Quick Bites',
]

export function SnapChefClient() {
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(subscribeMount, readMounted, readServerMounted)
  const storeSnapshot = useSyncExternalStore(subscribeStores, readStores, readServerStores)
  const [fridgeItems, favoriteIds, likedIds, isPro] = useMemo(
    () => JSON.parse(storeSnapshot) as [string[], string[], string[], boolean],
    [storeSnapshot]
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Meals')
  const [visibleRecipeLimit, setVisibleRecipeLimit] = useState(24)
  const [customItemInput, setCustomItemInput] = useState('')
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null)
  const [copied, setCopied] = useState(false)
  const [likeDeltas, setLikeDeltas] = useState<Record<string, number>>({})
  const [proModalOpen, setProModalOpen] = useState(false)
  const [servingMultiplier, setServingMultiplier] = useState(1)
  const [isCooking, setIsCooking] = useState(false)
  const [recipeLanguage, setRecipeLanguage] = useState<Language>('en')
  const [recipeSpeechRate, setRecipeSpeechRate] = useState<SpeechRate>(1.0)
  const [isRecipeSpeaking, setIsRecipeSpeaking] = useState(false)
  const [recipeSpeakingStep, setRecipeSpeakingStep] = useState<number | null>(null)
  const [activeTab, setActiveTab] = useState<'scan' | 'fridge' | 'recipes' | 'saved'>('scan')

  const stopRecipeSpeech = () => {
    speechManager.stop()
    setIsRecipeSpeaking(false)
    setRecipeSpeakingStep(null)
  }

  const runWithOptionalViewTransition = (update: () => void) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!prefersReduced && typeof document !== 'undefined' && 'startViewTransition' in document) {
      document.startViewTransition(update)
    } else {
      update()
    }
  }

  const navigateToTab = (tab: 'scan' | 'fridge' | 'recipes' | 'saved') => {
    runWithOptionalViewTransition(() => {
      setActiveTab(tab)
      setVisibleRecipeLimit(24)
      if (tab === 'recipes' && selectedCategory === 'Favorites') {
        setSelectedCategory('All Meals')
      } else if (tab === 'saved') {
        setSelectedCategory('Favorites')
      }
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
  }

  const handleCategoryClick = (cat: string) => {
    runWithOptionalViewTransition(() => {
      setSelectedCategory(cat)
      setVisibleRecipeLimit(24)
      if (cat === 'Favorites') {
        setActiveTab('saved')
      } else {
        setActiveTab('recipes')
      }
    })
  }

  const playRecipeSteps = (startIdx = 0, lang = recipeLanguage, rate = recipeSpeechRate) => {
    if (!selectedRecipe || startIdx >= selectedRecipe.instructions.length) {
      setIsRecipeSpeaking(false)
      setRecipeSpeakingStep(null)
      return
    }

    setRecipeSpeakingStep(startIdx)
    setIsRecipeSpeaking(true)

    const raw = selectedRecipe.instructions[startIdx]
    const textToSpeak = lang === 'es' ? translateInstructionStep(raw, 'es') : raw
    const stepPrefix = lang === 'es' ? `Paso ${startIdx + 1}. ` : `Step ${startIdx + 1}. `

    speechManager.speak(`${stepPrefix}${textToSpeak}`, {
      lang,
      rate,
      onStart: () => {
        setIsRecipeSpeaking(true)
        setRecipeSpeakingStep(startIdx)
      },
      onEnd: () => {
        if (selectedRecipe && startIdx + 1 < selectedRecipe.instructions.length) {
          playRecipeSteps(startIdx + 1, lang, rate)
        } else {
          setIsRecipeSpeaking(false)
          setRecipeSpeakingStep(null)
        }
      },
      onError: () => {
        setIsRecipeSpeaking(false)
        setRecipeSpeakingStep(null)
      },
    })
  }

  const toggleRecipeAudio = () => {
    if (isRecipeSpeaking) {
      stopRecipeSpeech()
    } else {
      playRecipeSteps(0)
    }
  }

  const handleRecipeSpeedChange = (rate: SpeechRate) => {
    setRecipeSpeechRate(rate)
    if (isRecipeSpeaking && recipeSpeakingStep !== null) {
      playRecipeSteps(recipeSpeakingStep, recipeLanguage, rate)
    }
  }

  const handleRecipeLanguageToggle = (lang: Language) => {
    setRecipeLanguage(lang)
    if (isRecipeSpeaking && recipeSpeakingStep !== null) {
      playRecipeSteps(recipeSpeakingStep, lang, recipeSpeechRate)
    }
  }

  const scannerRef = useRef<HTMLDivElement>(null)
  const recipesRef = useRef<HTMLDivElement>(null)
  const startCookingBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // Returning from Stripe Checkout: ask the server whether Stripe says this session is really paid.
    // Nothing in the address bar (like ?upgraded=true) unlocks Pro by itself.
    try {
      if (typeof window !== 'undefined' && window.location.search) {
        const params = new URLSearchParams(window.location.search)
        const sessionId = params.get('session_id')
        if (sessionId) {
          const cleanUrl = new URL(window.location.href)
          cleanUrl.searchParams.delete('session_id')
          cleanUrl.searchParams.delete('upgraded')
          window.history.replaceState({}, '', cleanUrl.pathname + (cleanUrl.search || ''))

          fetch('/api/stripe/verify-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId }),
          })
            .then((r) => r.json().catch(() => ({})))
            .then((d) => {
              if (d && d.ok) {
                setUserPro(true)
                toast.success('SnapChef Pro Activated! ⭐', {
                  description: 'Payment confirmed. Unlimited AI camera fridge scans unlocked.',
                })
              } else {
                toast.error('We could not confirm your payment', {
                  description: 'If you were charged, please contact us and we will fix it.',
                })
              }
            })
            .catch(() => {
              toast.error('We could not confirm your payment', {
                description: 'Please check your connection and try again.',
              })
            })
        }
      }
    } catch (err) {
      console.warn('Payment param check error:', err)
    }

  }, [])

  const handleToggleFavorite = (recipeId: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    const isFav = toggleFavoriteRecipe(recipeId)
    toast(isFav ? 'Saved to favorites! ⭐' : 'Removed from favorites')
  }

  const handleToggleLike = (recipeId: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    const { isLiked, delta } = toggleLikeRecipe(recipeId)
    setLikeDeltas((prev) => ({
      ...prev,
      [recipeId]: (prev[recipeId] || 0) + delta,
    }))
    if (isLiked) {
      toast.success('Liked this meal! ❤️')
    }
  }

  const handleAddCustomStaple = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = customItemInput.trim().toLowerCase()
    if (!clean) return
    addFridgeItems([clean])
    setCustomItemInput('')
    toast.success(`Added ${clean} to your fridge`)
  }

  const copyRecipe = async (recipe: Recipe) => {
    const text = `${recipe.title} (${recipe.category})\nPrep: ${recipe.prepTime} | Cook: ${recipe.cookTime} | Servings: ${recipe.servings}\n\nINGREDIENTS:\n${recipe.ingredients
      .map((i) => `• ${i.item} (${i.amount}) [${i.category}]`)
      .join('\n')}\n\nINSTRUCTIONS:\n${recipe.instructions
      .map((step, idx) => `${idx + 1}. ${step}`)
      .join('\n')}`

    await navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success('Recipe copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  // Filter and score recipes
  const processedRecipes = useMemo(() => {
    return ALL_RECIPES.map((recipe) => {
      const match = calculateRecipeMatch(recipe.ingredients, fridgeItems, true)

      return {
        ...recipe,
        matchedCount: match.matchedCount,
        totalRequired: match.totalRequired,
        nonStapleRequired: match.nonStapleRequired,
        nonStapleMatched: match.nonStapleMatched,
        stapleCount: match.stapleCount,
        matchScore: match.matchScore,
        isCompleteMatch: match.isCompleteMatch,
        isAlmostMatch: match.isAlmostMatch,
        matchedIngredients: match.matchedIngredients,
        missingIngredients: match.missingIngredients,
      }
    })
      .filter((recipe) => {
        if (selectedCategory === 'Favorites') {
          if (!favoriteIds.includes(recipe.id)) return false
        } else if (selectedCategory === '3-Ingredient') {
          if (recipe.ingredients.length > 4 && !recipe.id.startsWith('rec-3ing')) return false
        } else if (selectedCategory !== 'All Meals' && recipe.category !== selectedCategory) {
          return false
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const matchesTitle = recipe.title.toLowerCase().includes(q)
          const matchesDesc = recipe.description.toLowerCase().includes(q)
          const matchesIng = recipe.ingredients.some((ing) =>
            ing.item.toLowerCase().includes(q)
          )
          if (!matchesTitle && !matchesDesc && !matchesIng) return false
        }

        return true
      })
      .sort((a, b) => {
        // Show complete matches first, then highest percentage match
        if (a.isCompleteMatch && !b.isCompleteMatch) return -1
        if (!a.isCompleteMatch && b.isCompleteMatch) return 1
        if (a.isAlmostMatch && !b.isAlmostMatch) return -1
        if (!a.isAlmostMatch && b.isAlmostMatch) return 1
        return b.matchScore - a.matchScore
      })
  }, [fridgeItems, selectedCategory, searchQuery, favoriteIds])

  return (
    <div className="min-h-screen pb-24 md:pb-12 bg-background text-foreground">
      {/* =================================================================== */}
      {/* APP TOP NAVIGATION HEADER                                          */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-40 w-full border-b-2 border-border/80 bg-background/95 backdrop-blur-md">
        <div className="container max-w-screen-xl mx-auto px-2.5 sm:px-4 h-16 flex items-center justify-between gap-2">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-amber-500 text-white flex items-center justify-center shadow-md border-2 border-emerald-400">
              <ChefHat className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-base sm:text-xl tracking-tight bg-gradient-to-r from-foreground via-foreground to-emerald-600 bg-clip-text truncate">
                  SnapChef
                </span>
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-extrabold text-[10px] px-1.5 py-0.2 border border-emerald-500/30">
                  AI
                </Badge>
              </div>
              <p className="text-[10px] text-muted-foreground hidden sm:block font-medium">
                Snap your fridge. Cook in 15 mins.
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs (hidden on mobile where MobileNav dock is shown) */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {[
              { id: 'scan' as const, label: 'Scan', icon: Camera },
              { id: 'fridge' as const, label: `Fridge (${fridgeItems.length})`, icon: Refrigerator },
              { id: 'recipes' as const, label: 'Recipes', icon: BookOpen },
              { id: 'saved' as const, label: `Saved (${favoriteIds.length})`, icon: Heart },
            ].map((item) => {
              const Icon = item.icon
              const isCurrent = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => navigateToTab(item.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-2 min-h-10 rounded-xl text-xs font-bold transition-colors',
                    isCurrent
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-foreground/80 hover:text-foreground hover:bg-muted'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Pro Upgrade / Badge Button */}
            {isPro ? (
              <Badge className="bg-gradient-to-r from-amber-400 to-amber-500 text-amber-950 font-black border-2 border-amber-600 text-xs px-2.5 py-1 gap-1 shadow-sm">
                <Zap className="h-3.5 w-3.5 fill-amber-950" />
                <span>PRO ACTIVE</span>
              </Badge>
            ) : (
              <Button
                size="sm"
                onClick={() => setProModalOpen(true)}
                className="gap-1 font-black bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs h-9 px-2.5 sm:px-3 rounded-xl shadow-md border border-amber-400 active:scale-95"
              >
                <Zap className="h-3.5 w-3.5 fill-white" />
                <span className="sm:hidden">Pro</span>
                <span className="hidden sm:inline">Upgrade Pro</span>
              </Button>
            )}

            {/* Dark / Light Mode Toggle */}
            {mounted && (
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 border-2 border-border/80 rounded-xl shrink-0"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title="Toggle theme"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* MAIN CONTAINER                                                     */}
      {/* =================================================================== */}
      <main className="container max-w-screen-xl mx-auto px-4 py-5 md:py-8 pb-28 md:pb-8 space-y-6">
        {activeTab === 'scan' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* 1. Camera Scanner Section */}
            <div ref={scannerRef}>
              <CameraScanner
                onIngredientsAdded={() => {
                  setActiveTab('recipes')
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }}
                onOpenProModal={() => setProModalOpen(true)}
              />
            </div>
          </div>
        )}

        {activeTab === 'fridge' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* 1. Grand High-Class Header Across The Top (Above The Box) */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-8 rounded-full bg-emerald-500" />
                <span className="text-xs sm:text-sm font-extrabold tracking-widest uppercase text-emerald-600 dark:text-emerald-400">
                  Kitchen Inventory & Provisions
                </span>
              </div>

              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b-2 border-border/70">
                <div>
                  <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-black tracking-tight text-foreground drop-shadow-xs">
                    In Your Fridge
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground mt-1 max-w-xl font-medium">
                    Stock what you have on hand. SnapChef matches quick 3-ingredient dishes and 15-minute chef recipes instantly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Badge className="px-3.5 py-2 text-xs sm:text-base font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-2 border-emerald-500/40 rounded-2xl shadow-xs">
                    🧊 {fridgeItems.length} {fridgeItems.length === 1 ? 'Ingredient' : 'Ingredients'}
                  </Badge>
                  <Button
                    onClick={() => navigateToTab('scan')}
                    className="h-11 sm:h-12 px-4 sm:px-5 text-xs sm:text-base font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl gap-2 shadow-md border-2 border-emerald-400 active:scale-95"
                  >
                    <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span>Scan Camera</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* 2. Active Fridge Inventory & Staples Box */}
            <div className="relative overflow-hidden border-2 border-emerald-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
              {/* Photorealistic Fridge Background */}
              <div 
                className="absolute inset-0 z-0 bg-cover bg-center pointer-events-none"
                style={{
                  backgroundImage: "url('/fridge-bg.jpg')",
                }}
              />
              {/* Elegant dark glass scrim so the fridge interior is fully visible while all text and controls pop */}
              <div className="absolute inset-0 z-0 bg-black/65 dark:bg-black/75 pointer-events-none" />
              
              {/* All controls wrapped inside relative z-10 */}
              <div className="relative z-10 space-y-6 text-white">
                <div className="flex items-center justify-between gap-3 border-b-2 border-white/20 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl sm:text-3xl">🥦</span>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">
                        Stocked Shelves & Ingredients
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300">
                        {fridgeItems.length > 0 
                          ? `${fridgeItems.length} stocked ingredients ready to cook`
                          : 'Your fridge is currently empty — tap staples below to stock it'}
                      </p>
                    </div>
                  </div>

                  {fridgeItems.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        clearFridgeItems()
                        toast.info('Fridge cleared')
                      }}
                      className="h-10 px-4 text-xs sm:text-sm text-slate-200 hover:text-rose-400 font-extrabold hover:bg-white/10 rounded-xl border border-white/20"
                    >
                      Clear All
                    </Button>
                  )}
                </div>

                {/* Big Button To Cook With These Items */}
                {fridgeItems.length > 0 && (
                  <Button
                    onClick={() => navigateToTab('recipes')}
                    className="w-full h-auto min-h-14 sm:min-h-16 py-3 px-4 whitespace-normal text-center rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-sm sm:text-lg shadow-xl shadow-emerald-950/50 flex items-center justify-center gap-2 sm:gap-3 active:scale-[0.98] transition-all border-2 border-emerald-300/60"
                  >
                    <span>🍳 Cook With These Ingredients ({processedRecipes.length} Meals Ready)</span>
                    <ArrowRight className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                  </Button>
                )}

                {/* Active Items Chips */}
                {fridgeItems.length > 0 ? (
                  <div className="space-y-3">
                    <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-200 block">
                      Stocked Ingredients ({fridgeItems.length}):
                    </span>
                    <div className="flex flex-wrap items-center gap-2 max-h-64 overflow-y-auto pr-1">
                      {fridgeItems.map((item) => (
                        <Badge
                          key={item}
                          className="capitalize gap-2 pl-4 pr-2 py-2 text-sm sm:text-base border-2 border-white/30 bg-black/70 backdrop-blur-md text-white font-extrabold rounded-2xl shadow-md hover:border-emerald-400 hover:bg-black/85 transition-all"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${item} from fridge`}
                            onClick={() => {
                              toggleFridgeItem(item)
                            }}
                            className="h-6 w-6 inline-flex items-center justify-center hover:text-rose-400 hover:bg-white/20 rounded-full transition-colors"
                          >
                            <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center text-slate-300 bg-black/50 backdrop-blur-md rounded-2xl border-2 border-white/15 space-y-2 px-4">
                    <p className="font-extrabold text-white text-base sm:text-lg">Your fridge is empty</p>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                      Snap a photo of your shelves or tap the quick staples below to add what you have!
                    </p>
                  </div>
                )}

                {/* Quick Staple One-Tap Chips */}
                <div className="space-y-3 pt-3 border-t-2 border-white/20">
                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-200 block">
                    Quick Add Common Staples:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_STAPLES.map((st) => {
                      const isActive = fridgeItems.some((f) => {
                        const lf = f.toLowerCase().trim()
                        const lk = st.key.toLowerCase().trim()
                        return lf === lk || lf === `${lk}s` || `${lf}s` === lk || lf.includes(lk) || lk.includes(lf)
                      })
                      return (
                        <button
                          key={st.key}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            toggleFridgeItem(st.key)
                          }}
                          className={cn(
                            'inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all border-2 select-none active:scale-95 shadow-md',
                            isActive
                              ? 'bg-emerald-500 text-white border-emerald-300 shadow-emerald-500/40 ring-2 ring-emerald-300/40'
                              : 'bg-black/70 hover:bg-black/90 backdrop-blur-md text-slate-100 border-white/25 hover:border-emerald-400'
                          )}
                        >
                          <span className="text-base sm:text-lg">{st.icon}</span>
                          <span>{st.name}</span>
                          {isActive ? (
                            <Check className="h-4 w-4 ml-0.5 stroke-[3]" />
                          ) : (
                            <Plus className="h-4 w-4 ml-0.5 text-slate-400" />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  {/* Custom Item Form */}
                  <form onSubmit={handleAddCustomStaple} className="flex gap-2.5 pt-3">
                    <Input
                      aria-label="Add an ingredient"
                      placeholder="Type any other ingredient (e.g. mushrooms, soy sauce, noodles)..."
                      value={customItemInput}
                      onChange={(e) => setCustomItemInput(e.target.value)}
                      className="h-12 sm:h-13 text-sm sm:text-base rounded-2xl border-2 border-white/30 bg-black/75 backdrop-blur-md text-white placeholder:text-slate-400 px-4 focus:border-emerald-400"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-12 sm:h-13 px-6 sm:px-7 font-black text-sm sm:text-base rounded-2xl shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg border-2 border-emerald-400 active:scale-95"
                    >
                      <Plus className="h-5 w-5 mr-1" />
                      Add
                    </Button>
                  </form>
                </div>
              </div>
            </div>

            {/* 3. Meals Ready To Cook Preview Grid Directly Below Box */}
            {fridgeItems.length > 0 && (
              <div className="space-y-4 pt-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-foreground flex items-center gap-2">
                      <span>🍳 Ready To Cook Now</span>
                      <Badge className="bg-emerald-500 text-white font-extrabold text-xs">
                        {processedRecipes.length} Matches
                      </Badge>
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground font-medium">
                      Dishes you can make with your {fridgeItems.length} ingredients — pantry essentials (oil, salt, pepper) are assumed ready!
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveTab('recipes')
                      window.scrollTo({ top: 0, behavior: 'instant' })
                    }}
                    className="h-11 px-5 rounded-2xl font-black border-2 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-xs sm:text-sm shrink-0 gap-1.5"
                  >
                    <span>View All ({processedRecipes.length})</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {processedRecipes.slice(0, 6).map((recipe) => {
                    const isFav = favoriteIds.includes(recipe.id)
                    const isLiked = likedIds.includes(recipe.id)
                    const currentLikes = recipe.likes + (likeDeltas[recipe.id] || 0)

                    return (
                      <Card
                        key={recipe.id}
                        className="group border-2 border-border/80 hover:border-emerald-500/70 hover:shadow-xl transition-all duration-200 flex flex-col justify-between overflow-hidden bg-card rounded-3xl"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted/40">
                          <img
                            src={recipe.imageUrl}
                            alt={recipe.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src =
                                'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
                            <Badge variant="secondary" className="text-[10px] font-bold bg-background/90 backdrop-blur-xs shadow-xs text-foreground border border-border/60">
                              {recipe.category}
                            </Badge>
                            <span
                              className={cn(
                                'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-black tabular-nums shadow-xs backdrop-blur-xs border',
                                recipe.isCompleteMatch
                                  ? 'bg-emerald-500 text-white border-emerald-400'
                                  : recipe.isAlmostMatch
                                  ? 'bg-amber-500 text-white border-amber-400'
                                  : 'bg-background/90 text-foreground border-border/60'
                              )}
                            >
                              {recipe.isCompleteMatch
                                ? '✨ Ready to Cook!'
                                : recipe.isAlmostMatch
                                ? 'Missing 1 item'
                                : `${recipe.matchedCount}/${recipe.totalRequired} in Fridge`}
                            </span>
                          </div>

                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                            <button
                              type="button"
                              onClick={(e) => handleToggleFavorite(recipe.id, e)}
                              aria-label={isFav ? `Remove ${recipe.title} from favorites` : `Add ${recipe.title} to favorites`}
                              aria-pressed={isFav}
                              title={isFav ? 'Remove favorite' : 'Add to favorites'}
                              className={cn(
                                'h-8 w-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-85 border shadow-sm',
                                isFav
                                  ? 'bg-amber-500 text-white border-amber-400 shadow-amber-500/40'
                                  : 'bg-black/60 hover:bg-black/80 text-white border-white/25'
                              )}
                            >
                              <Star className={cn('h-3.5 w-3.5', isFav && 'fill-white')} />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleToggleLike(recipe.id, e)}
                              aria-label={isLiked ? `Unlike ${recipe.title}` : `Like ${recipe.title}`}
                              aria-pressed={isLiked}
                              title={isLiked ? 'Unlike' : 'Like'}
                              className={cn(
                                'h-8 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold backdrop-blur-md transition-all active:scale-85 border shadow-sm tabular-nums',
                                isLiked
                                  ? 'bg-rose-500 text-white border-rose-400 shadow-rose-500/40'
                                  : 'bg-black/60 hover:bg-black/80 text-white border-white/25'
                              )}
                            >
                              <Heart className={cn('h-3.5 w-3.5', isLiked && 'fill-white text-white')} />
                              <span>{currentLikes}</span>
                            </button>
                          </div>

                          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white text-[11px] font-medium drop-shadow-sm">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3 text-amber-400" />
                              {recipe.cookTime}
                            </span>
                            <span className="flex items-center gap-1 text-white/90">
                              <Users className="h-3 w-3" />
                              {recipe.servings} servings
                            </span>
                          </div>
                        </div>

                        <CardHeader className="p-4 pb-2">
                          <h3 className="font-extrabold text-base tracking-tight leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                            {recipe.title}
                          </h3>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {recipe.description}
                          </p>
                        </CardHeader>

                        <CardFooter className="p-4 pt-1 flex items-center justify-between gap-2 border-t border-border/40 mt-2">
                          <Button
                            size="sm"
                            className="w-full h-9 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs text-xs"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedRecipe(recipe)
                            }}
                          >
                            <span>View Recipe</span>
                            <ArrowRight className="h-3.5 w-3.5 ml-1" />
                          </Button>
                        </CardFooter>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {(activeTab === 'recipes' || activeTab === 'saved') && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-foreground">
                {activeTab === 'saved' ? 'Saved Recipes' : 'Recipes for Your Fridge'}
              </h1>
              <span className="text-xs font-bold text-muted-foreground">
                {processedRecipes.length} {processedRecipes.length === 1 ? 'recipe' : 'recipes'}
              </span>
            </div>
            <AiLeftoverGenerator
              buttonVariant="banner"
              onCookRecipe={(recipe) => {
                setSelectedRecipe(recipe)
                setIsCooking(true)
              }}
              onOpenProModal={() => setProModalOpen(true)}
            />

            {/* 4. Search & Category Filters Bar */}
            <div ref={recipesRef} className="space-y-3 pt-2">
          {/* Search Input */}
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              aria-label="Search recipes"
              placeholder="Search 1,200+ recipes by name or ingredient..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setVisibleRecipeLimit(24) }}
              className="pl-10 h-11 text-xs md:text-sm rounded-2xl border-2 border-border/80 shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear recipe search"
                onClick={() => { setSearchQuery(''); setVisibleRecipeLimit(24) }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 sm:flex-wrap sm:mx-0 sm:px-0">
            {MEAL_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat
              if (cat === 'Favorites') {
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleCategoryClick(cat)}
                    className={cn(
                      'shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border-2 select-none active:scale-95 shadow-2xs',
                      isActive
                        ? 'bg-gradient-to-tr from-amber-500 to-orange-500 text-white border-amber-600 shadow-sm'
                        : 'bg-card text-foreground border-border/80 hover:border-amber-400'
                    )}
                  >
                    <Star className={cn('h-3.5 w-3.5', isActive ? 'fill-white' : 'fill-amber-500 text-amber-500')} />
                    <span>Favorites</span>
                    <span className={cn('text-[10px] px-1.5 py-0.2 rounded-full font-extrabold', isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground')}>
                      {favoriteIds.length}
                    </span>
                  </button>
                )
              }

              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleCategoryClick(cat)}
                  className={cn(
                    'shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border-2 select-none active:scale-95 shadow-2xs',
                    isActive
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                      : 'bg-card text-foreground border-border/80 hover:border-emerald-500'
                  )}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>

        {/* 5. Recipes Grid */}
        {processedRecipes.length === 0 ? (
          <Card className="border-dashed border-2 border-border/80 flex flex-col items-center justify-center p-8 md:p-12 text-center min-h-[250px] bg-muted/5 rounded-3xl">
            <div className="h-14 w-14 rounded-2xl bg-orange-500/10 text-orange-500 flex items-center justify-center mb-3">
              <UtensilsCrossed className="h-7 w-7" />
            </div>
            {activeTab === 'saved' && !searchQuery.trim() ? (
              <>
                <h2 className="font-extrabold text-base md:text-lg mb-1">No saved recipes yet</h2>
                <p className="text-xs text-muted-foreground max-w-sm mb-4 leading-relaxed">
                  Tap the star button on any recipe card to save your favorites here.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-2 font-bold"
                  onClick={() => navigateToTab('recipes')}
                >
                  Browse Recipes
                </Button>
              </>
            ) : (
              <>
                <h2 className="font-extrabold text-base md:text-lg mb-1">No matching recipes found</h2>
                <p className="text-xs text-muted-foreground max-w-sm mb-4 leading-relaxed">
                  Try adding more staples to your fridge or clearing the search filter to browse all 1,200 recipes!
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-2 font-bold"
                  onClick={() => {
                    setSearchQuery('')
                    setSelectedCategory('All Meals')
                    setVisibleRecipeLimit(24)
                  }}
                >
                  Reset Filters
                </Button>
              </>
            )}
          </Card>
        ) : (
          <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {processedRecipes.slice(0, visibleRecipeLimit).map((recipe) => {
              const isFav = favoriteIds.includes(recipe.id)
              const isLiked = likedIds.includes(recipe.id)
              const currentLikes = recipe.likes + (likeDeltas[recipe.id] || 0)

              return (
                <Card
                  key={recipe.id}
                  className="group border-2 border-border/80 hover:border-emerald-500/70 hover:shadow-xl transition-all duration-200 flex flex-col justify-between overflow-hidden bg-card rounded-3xl"
                >
                  {/* Recipe Image with Overlays */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted/40">
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    {/* Top Left: Category & Match Badge */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
                      <Badge variant="secondary" className="text-[10px] font-bold bg-background/90 backdrop-blur-xs shadow-xs text-foreground border border-border/60">
                        {recipe.category}
                      </Badge>
                      {fridgeItems.length > 0 && (
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-black tabular-nums shadow-xs backdrop-blur-xs border',
                            recipe.isCompleteMatch
                              ? 'bg-emerald-500 text-white border-emerald-400'
                              : recipe.isAlmostMatch
                              ? 'bg-amber-500 text-white border-amber-400'
                              : 'bg-background/90 text-foreground border-border/60'
                          )}
                        >
                          {recipe.isCompleteMatch
                            ? '✨ Ready to Cook!'
                            : recipe.isAlmostMatch
                            ? 'Missing 1 item'
                            : `${recipe.matchedCount}/${recipe.totalRequired} in Fridge`}
                        </span>
                      )}
                    </div>

                    {/* Top Right: Favorite & Like Buttons */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(recipe.id, e)}
                        aria-label={isFav ? `Remove ${recipe.title} from favorites` : `Add ${recipe.title} to favorites`}
                        aria-pressed={isFav}
                        title={isFav ? 'Remove favorite' : 'Add to favorites'}
                        className={cn(
                          'h-8 w-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-85 border shadow-sm',
                          isFav
                            ? 'bg-amber-500 text-white border-amber-400 shadow-amber-500/40'
                            : 'bg-black/60 hover:bg-black/80 text-white border-white/25'
                        )}
                      >
                        <Star className={cn('h-3.5 w-3.5', isFav && 'fill-white')} />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleToggleLike(recipe.id, e)}
                        aria-label={isLiked ? `Unlike ${recipe.title}` : `Like ${recipe.title}`}
                        aria-pressed={isLiked}
                        title={isLiked ? 'Unlike' : 'Like'}
                        className={cn(
                          'h-8 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold backdrop-blur-md transition-all active:scale-85 border shadow-sm tabular-nums',
                          isLiked
                            ? 'bg-rose-500 text-white border-rose-400 shadow-rose-500/40'
                            : 'bg-black/60 hover:bg-black/80 text-white border-white/25'
                        )}
                      >
                        <Heart className={cn('h-3.5 w-3.5', isLiked && 'fill-white text-white')} />
                        <span>{currentLikes}</span>
                      </button>
                    </div>

                    {/* Bottom Metadata */}
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white text-[11px] font-medium drop-shadow-sm">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-amber-400" />
                        {recipe.cookTime}
                      </span>
                      <span className="flex items-center gap-1 text-white/90">
                        <Users className="h-3 w-3" />
                        {recipe.servings} Servings
                      </span>
                    </div>
                  </div>

                  <CardHeader className="p-4 pb-2 space-y-1">
                    <h3 className="font-bold text-sm md:text-base leading-snug group-hover:text-emerald-600 transition-colors line-clamp-1">
                      {recipe.title}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {recipe.description}
                    </p>
                  </CardHeader>

                  <CardContent className="p-4 pt-1 pb-3 flex-1">
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                        Ingredients ({recipe.ingredients.length}):
                      </span>
                      <div className="flex flex-wrap gap-1 max-h-16 overflow-hidden">
                        {recipe.ingredients.map((ing) => {
                          const isMatched = fridgeItems.some(
                            (f) =>
                              ing.standardKey.toLowerCase().includes(f) ||
                              f.includes(ing.standardKey.toLowerCase())
                          )
                          return (
                            <span
                              key={ing.item}
                              className={cn(
                                'inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border font-semibold',
                                isMatched
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : 'bg-muted/40 text-muted-foreground border-border/50'
                              )}
                            >
                              {isMatched && <Check className="h-2.5 w-2.5 text-emerald-600" />}
                              {ing.item}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  </CardContent>

                  <CardFooter className="p-3.5 pt-2 border-t-2 border-border/50 flex items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/10">
                    <span className="text-[11px] font-medium">
                      Difficulty: <strong className="text-foreground">{recipe.difficulty}</strong>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 px-3.5 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs text-xs"
                      onClick={() => setSelectedRecipe(recipe)}
                    >
                      <span>View Recipe</span>
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
          {processedRecipes.length > visibleRecipeLimit && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setVisibleRecipeLimit((prev) => prev + 24)}
                className="h-11 px-6 rounded-2xl border-2 font-bold text-sm"
              >
                Show 24 More Recipes ({processedRecipes.length - visibleRecipeLimit} remaining)
              </Button>
            </div>
          )}
          </div>
        )}
          </div>
        )}

      </main>
      {/* =================================================================== */}
      {/* FULL RECIPE DETAIL DIALOG                                          */}
      {/* =================================================================== */}
      <Dialog
        open={selectedRecipe !== null && !isCooking}
        onOpenChange={(open) => {
          if (!open) {
            stopRecipeSpeech()
            setSelectedRecipe(null)
            setTimeout(() => setServingMultiplier(1), 300) // Reset after animation
          }
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-5 md:p-6 border-2 border-border/80 rounded-3xl">
          {selectedRecipe && (
            <div className="space-y-5">
              <DialogHeader className="text-left space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="text-xs font-semibold">
                      {selectedRecipe.category}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {recipeLanguage === 'es' ? 'Dificultad:' : 'Difficulty:'}{' '}
                      <strong>{selectedRecipe.difficulty}</strong>
                    </span>

                    {/* Language Switcher */}
                    <div className="inline-flex items-center rounded-full bg-muted p-0.5 border border-border/80">
                      <button
                        type="button"
                        aria-pressed={recipeLanguage === 'en'}
                        onClick={() => handleRecipeLanguageToggle('en')}
                        className={cn(
                          'px-2.5 py-1 min-h-7 text-[11px] font-black rounded-full transition-all flex items-center gap-1',
                          recipeLanguage === 'en'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <span>🇺🇸</span> EN
                      </button>
                      <button
                        type="button"
                        aria-pressed={recipeLanguage === 'es'}
                        onClick={() => handleRecipeLanguageToggle('es')}
                        className={cn(
                          'px-2.5 py-1 min-h-7 text-[11px] font-black rounded-full transition-all flex items-center gap-1',
                          recipeLanguage === 'es'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <span>🇲🇽</span> ES
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={likedIds.includes(selectedRecipe.id)}
                      onClick={() => handleToggleLike(selectedRecipe.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 min-h-8 rounded-full border-2 transition-all active:scale-95 shadow-2xs',
                        likedIds.includes(selectedRecipe.id)
                          ? 'bg-rose-500 text-white border-rose-600 shadow-rose-500/25'
                          : 'bg-background hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 border-border/80'
                      )}
                      title={likedIds.includes(selectedRecipe.id) ? 'Unlike meal' : 'Like meal'}
                    >
                      <Heart
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          likedIds.includes(selectedRecipe.id) ? 'fill-white text-white scale-110' : 'text-muted-foreground'
                        )}
                      />
                      <span>{(selectedRecipe.likes || 0) + (likeDeltas[selectedRecipe.id] || 0)}</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={favoriteIds.includes(selectedRecipe.id)}
                      onClick={() => handleToggleFavorite(selectedRecipe.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 min-h-8 rounded-full border-2 transition-all active:scale-95 shadow-2xs',
                        favoriteIds.includes(selectedRecipe.id)
                          ? 'bg-amber-400 text-amber-950 border-amber-500 shadow-amber-400/25'
                          : 'bg-background hover:bg-amber-400/10 text-muted-foreground hover:text-amber-600 border-border/80'
                      )}
                      title={favoriteIds.includes(selectedRecipe.id) ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Star
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          favoriteIds.includes(selectedRecipe.id) ? 'fill-amber-950 text-amber-950 scale-110' : 'text-muted-foreground'
                        )}
                      />
                      <span>{favoriteIds.includes(selectedRecipe.id) ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </div>

                <DialogTitle className="text-lg md:text-xl font-black leading-snug">
                  {selectedRecipe.title}
                </DialogTitle>
                <DialogDescription className="text-xs leading-relaxed">
                  {selectedRecipe.description}
                </DialogDescription>
              </DialogHeader>

              {/* Prep & Yield Bar */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-muted/40 border-2 border-border/60 text-center text-xs">
                <div>
                  <span className="text-[10px] text-muted-foreground block uppercase font-medium">Prep</span>
                  <span className="font-bold text-foreground">{selectedRecipe.prepTime}</span>
                </div>
                <div className="border-x-2 border-border/60">
                  <span className="text-[10px] text-muted-foreground block uppercase font-medium">Cook</span>
                  <span className="font-bold text-foreground">{selectedRecipe.cookTime}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block uppercase font-medium">Yield</span>
                  <span className="font-bold text-foreground">{selectedRecipe.servings * servingMultiplier} Servings</span>
                </div>
              </div>

              {/* Serving Scaler & Nutrition */}
              <div className="space-y-4 pt-2">
                 <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Scale Recipe:</span>
                    <div className="flex gap-2">
                       {[1, 2, 3, 4].map(num => (
                         <Button 
                            key={num} 
                            size="sm" 
                            aria-pressed={servingMultiplier === num}
                            variant={servingMultiplier === num ? 'default' : 'outline'} 
                            onClick={() => setServingMultiplier(num)} 
                            className={cn("h-8 w-10 text-xs font-bold border-2 transition-all", servingMultiplier === num ? "bg-emerald-600 hover:bg-emerald-700" : "")}
                         >
                            {num}x
                         </Button>
                       ))}
                    </div>
                 </div>
                 
                 <div className="grid grid-cols-4 gap-2">
                    {(() => {
                       const nut = getRecipeNutrition(selectedRecipe, servingMultiplier);
                       return [
                          { label: 'Calories', val: nut.cal },
                          { label: 'Protein', val: nut.pro + 'g' },
                          { label: 'Carbs', val: nut.carb + 'g' },
                          { label: 'Fat', val: nut.fat + 'g' },
                       ].map(n => (
                          <div key={n.label} className="bg-muted/30 border-2 border-border/60 rounded-xl p-2 text-center flex flex-col items-center justify-center">
                            <span className="text-[10px] text-muted-foreground uppercase font-bold">{n.label}</span>
                            <span className="text-sm font-black text-foreground">{n.val}</span>
                          </div>
                       ))
                    })()}
                 </div>
                 <p className="text-center text-[11px] text-muted-foreground">
                    Rough estimate per serving, based on ingredient types. Not exact nutrition facts.
                 </p>
              </div>

              {/* Ingredients Breakdown */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Ingredients by Category:
                </h4>
                <div className="space-y-2.5">
                  {['Proteins', 'Produce', 'Dairy', 'Pantry & Grains', 'Spices & Sauces'].map(
                    (cat) => {
                      const itemsInCat = selectedRecipe.ingredients.filter(
                        (i) => i.category === cat
                      )
                      if (itemsInCat.length === 0) return null

                      return (
                        <div key={cat} className="space-y-1">
                          <span
                            className={cn(
                              'inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border',
                              INGREDIENT_CATEGORY_COLORS[cat] || 'bg-muted text-foreground'
                            )}
                          >
                            {cat}
                          </span>
                          <ul className="divide-y-2 divide-border/60 rounded-xl border-2 border-border/70 bg-card overflow-hidden text-xs shadow-2xs">
                            {itemsInCat.map((ing) => {
                              const inFridge = fridgeItems.some(
                                (f) =>
                                  ing.standardKey.toLowerCase().includes(f) ||
                                  f.includes(ing.standardKey.toLowerCase())
                              )
                              return (
                                <li
                                  key={ing.item}
                                  className={cn(
                                    'flex items-center justify-between p-2.5 px-3',
                                    inFridge && 'bg-emerald-500/10'
                                  )}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <span
                                      className={cn(
                                        'h-5 w-5 rounded-full flex items-center justify-center text-[10px] border-2',
                                        inFridge
                                          ? 'bg-emerald-500 text-white border-emerald-600 font-bold shadow-xs'
                                          : 'border-border/80 text-muted-foreground bg-muted/40'
                                      )}
                                    >
                                      {inFridge ? '✓' : '•'}
                                    </span>
                                    <span className="font-semibold text-foreground">
                                      {translateIngredientName(ing.item, recipeLanguage)}
                                    </span>
                                    {inFridge && (
                                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold px-1.5 py-0.2 rounded bg-emerald-500/15">
                                        (In Fridge)
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-muted-foreground font-mono text-[11px] font-semibold">
                                    {scaleIngredientAmount(ing.amount, servingMultiplier)}
                                  </span>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      )
                    }
                  )}
                </div>
              </div>

              {/* Step-by-Step Instructions & Audio Read-Aloud */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <ChefHat className="h-4 w-4 text-emerald-600" />
                    {recipeLanguage === 'es' ? 'Instrucciones de Cocina:' : 'Cooking Instructions:'}
                  </h4>

                  {/* Read Aloud Button */}
                  <Button
                    type="button"
                    size="sm"
                    onClick={toggleRecipeAudio}
                    className={cn(
                      'h-8 px-3 rounded-xl text-xs font-black gap-1.5 transition-all shadow-xs active:scale-95',
                      isRecipeSpeaking
                        ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse motion-reduce:animate-none'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    )}
                  >
                    {isRecipeSpeaking ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5" />
                        <span>{recipeLanguage === 'es' ? 'Detener' : 'Stop Audio'}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{recipeLanguage === 'es' ? 'Escuchar Receta' : 'Read Instructions'}</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Speed Controls (0.5x to 1.5x) */}
                <div className="flex items-center justify-between bg-muted/40 px-3 py-1.5 rounded-xl border border-border/60 text-[11px]">
                  <span className="font-bold text-muted-foreground">
                    {recipeLanguage === 'es' ? 'Velocidad de voz:' : 'Audio Speed:'}
                  </span>
                  <div className="flex items-center gap-1">
                    {SPEECH_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        aria-pressed={recipeSpeechRate === rate}
                        onClick={() => handleRecipeSpeedChange(rate)}
                        className={cn(
                          'px-2 py-1 min-h-7 rounded-md font-mono font-bold text-[11px] transition-all',
                          recipeSpeechRate === rate
                            ? 'bg-foreground text-background shadow-xs font-black'
                            : 'bg-background/80 hover:bg-background text-foreground/80 border border-border/50'
                        )}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>

                <ol className="space-y-2.5">
                  {selectedRecipe.instructions.map((step, idx) => {
                    const displayedStep =
                      recipeLanguage === 'es' ? translateInstructionStep(step, 'es') : step
                    const isCurrent = isRecipeSpeaking && recipeSpeakingStep === idx

                    return (
                      <li
                        key={idx}
                        className={cn(
                          'flex gap-3 text-xs leading-relaxed p-2 rounded-xl transition-all',
                          isCurrent
                            ? 'bg-emerald-500/15 border-2 border-emerald-500/40 shadow-xs'
                            : 'hover:bg-muted/30'
                        )}
                      >
                        <span
                          className={cn(
                            'h-6 w-6 rounded-full flex items-center justify-center font-extrabold text-[11px] shrink-0 mt-0.5 shadow-xs transition-colors',
                            isCurrent
                              ? 'bg-emerald-600 text-white animate-bounce motion-reduce:animate-none'
                              : 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white'
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={cn(
                            'font-medium',
                            isCurrent ? 'text-emerald-950 dark:text-emerald-100 font-bold' : 'text-foreground'
                          )}
                        >
                          {displayedStep}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>

              {/* Finished Dish Presentation Photo */}
              <div className="space-y-2.5 pt-3 border-t-2 border-border/60">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Camera className="h-3.5 w-3.5 text-emerald-600" />
                    Finished Dish Presentation:
                  </h4>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                    Plated & Ready to Serve
                  </span>
                </div>

                <div className="relative rounded-2xl overflow-hidden border-2 border-border/70 shadow-md group bg-muted/30">
                  <div className="aspect-[16/10] w-full overflow-hidden relative">
                    <img
                      src={selectedRecipe.imageUrl}
                      alt={selectedRecipe.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                    <div className="absolute bottom-3 left-3 right-3 text-white pointer-events-none">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-emerald-600 text-white shadow-xs">
                          {selectedRecipe.category}
                        </span>
                        <span className="text-[11px] text-white/80 font-medium">
                          {selectedRecipe.cookTime} • {selectedRecipe.servings} Servings
                        </span>
                      </div>
                      <h5 className="font-extrabold text-sm md:text-base leading-tight drop-shadow-sm">
                        {selectedRecipe.title}
                      </h5>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-center text-muted-foreground italic">
                  ✨ What your completed {selectedRecipe.title} looks like once prepared and plated hot!
                </p>
              </div>

              {/* 1-Click Grocery Cart Delivery */}
              <div className="pt-2">
                <GroceryAffiliate ingredients={selectedRecipe.ingredients} recipeTitle={selectedRecipe.title} />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t-2 border-border/60 flex flex-col gap-2">
                <Button
                  ref={startCookingBtnRef}
                  size="lg"
                  className="w-full gap-2 text-sm font-black bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-lg h-12 rounded-2xl active:scale-98"
                  onClick={() => {
                    stopRecipeSpeech()
                    setIsCooking(true)
                  }}
                >
                  <Flame className="h-4 w-4 fill-white" />
                  <span>{recipeLanguage === 'es' ? 'Empezar a Cocinar' : 'Start Cooking'}</span>
                </Button>
                
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      'gap-1.5 text-xs font-bold border-2 transition-all flex-1',
                      favoriteIds.includes(selectedRecipe.id)
                        ? 'bg-amber-400/20 text-amber-950 dark:text-amber-200 border-amber-500'
                        : 'border-border/80 text-foreground hover:border-amber-400'
                    )}
                    onClick={() => handleToggleFavorite(selectedRecipe.id)}
                  >
                    <Star
                      className={cn(
                        'h-3.5 w-3.5',
                        favoriteIds.includes(selectedRecipe.id) ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'
                      )}
                    />
                    <span>{favoriteIds.includes(selectedRecipe.id) ? 'Favorited ⭐' : 'Favorite'}</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs flex-1 border-2 font-bold"
                    onClick={() => copyRecipe(selectedRecipe)}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Recipe</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Pro Upgrade Modal */}
      {proModalOpen && <ProUpgradeModal open={proModalOpen} onOpenChange={setProModalOpen} />}

      {/* Mobile Floating App Dock */}
      <MobileNav
        activeTab={activeTab}
        onTabChange={(tab) => navigateToTab(tab as 'scan' | 'fridge' | 'recipes' | 'saved')}
        onScanClick={() => navigateToTab('scan')}
        onOpenProModal={() => setProModalOpen(true)}
        savedCount={favoriteIds.length}
      />

      {/* Cook Mode Fullscreen Overlay */}
      {isCooking && selectedRecipe && (
        <CookMode
          recipe={selectedRecipe}
          onClose={() => {
            setIsCooking(false)
            requestAnimationFrame(() => startCookingBtnRef.current?.focus())
          }}
          servingMultiplier={servingMultiplier}
          initialLanguage={recipeLanguage}
        />
      )}
    </div>
  )
}
