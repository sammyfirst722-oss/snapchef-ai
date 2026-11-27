// @vitest-environment jsdom
import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CookMode } from '@/components/cook-mode'
import { ProUpgradeModal } from '@/components/pro-upgrade-modal'
import { SnapChefClient } from '@/components/snapchef-client'
import { AiLeftoverGenerator } from '@/components/ai-leftover-generator'
import { saveFridgeItems } from '@/lib/fridge-store'
import type { Recipe } from '@/lib/recipes-data'

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}) })
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear() })

const recipe: Recipe = {
  id: 'test', title: 'Test meal', category: 'Dinner', prepTime: '5 min',
  cookTime: '5 min', servings: 1, difficulty: 'Easy', description: 'Test',
  ingredients: [], instructions: ['Cook for 2 min', 'Rest for 3 min'],
  tags: [], imageUrl: '', likes: 0,
}

describe('human UI changes', () => {
  it('keeps the timer running when auto-read changes and resets it for the next step', () => {
    vi.useFakeTimers()
    render(<CookMode recipe={recipe} onClose={() => {}} />)
    expect(screen.getByText('2:00')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /start timer/i }))
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByText('1:59')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /auto-read/i }))
    expect(screen.getByText('1:59')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^next/i }))
    expect(screen.getByText('3:00')).toBeTruthy()
    expect(screen.getByRole('button', { name: /start timer/i })).toBeTruthy()
  })

  it('requires a fresh paid-plan choice each time the dialog opens', () => {
    function Example() {
      const [open, setOpen] = useState(false)
      return <><button onClick={() => setOpen(true)}>Open plans</button>{open && <ProUpgradeModal open={open} onOpenChange={setOpen} />}</>
    }
    render(<Example />)
    fireEvent.click(screen.getByRole('button', { name: 'Open plans' }))
    expect((screen.getByRole('button', { name: /choose a plan to continue/i }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /lifetime pass/i }))
    expect(screen.getByRole('button', { name: /lifetime pass/i }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Open plans' }))
    expect((screen.getByRole('button', { name: /choose a plan to continue/i }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows saved fridge changes and responds to updates from the fridge store', () => {
    localStorage.setItem('snapchef_fridge_items_v1', JSON.stringify(['zucchini']))
    render(<SnapChefClient />)
    fireEvent.click(screen.getByRole('button', { name: /^fridge$/i }))
    expect(screen.getAllByText(/zucchini/i).length).toBeGreaterThan(0)
    act(() => { saveFridgeItems(['carrots']) })
    expect(screen.getAllByText(/carrots/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/zucchini/i)).toBeNull()
  })

  it('reflects the stored AI allowance and Pro status without opening the dialog', () => {
    localStorage.setItem('snapchef_ai_generations_today', JSON.stringify({ date: new Date().toISOString().slice(0, 10), count: 2 }))
    render(<AiLeftoverGenerator />)
    expect(screen.getByText('3 free tries left today')).toBeTruthy()
    act(() => {
      localStorage.setItem('snapchef_pro_status_v1', 'true')
      window.dispatchEvent(new Event('snapchef_pro_changed'))
    })
    expect(screen.queryByText('3 free tries left today')).toBeNull()
  })

  it('closes CookMode on Escape and exposes dialog semantics', () => {
    const onClose = vi.fn()
    render(<CookMode recipe={recipe} onClose={onClose} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('provides primary navigation tabs and View Recipe buttons on the Recipes tab', () => {
    render(<SnapChefClient />)
    const primaryNav = screen.getByRole('navigation', { name: 'Primary' })
    expect(primaryNav).toBeTruthy()
    fireEvent.click(primaryNav.querySelectorAll('button')[2])
    expect(screen.getAllByRole('button', { name: /view recipe/i }).length).toBeGreaterThan(0)
  })
})
