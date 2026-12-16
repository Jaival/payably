import { describe, expect, it } from 'vitest'
import {
  appearanceAttributes,
  appearanceScope,
  publicAppearance,
  userAppearance,
} from './appearance'

const fallback = { style: 'clean', palette: 'teal', strength: 'full' }

describe('userAppearance', () => {
  it('reads the saved style, palette and strength', () => {
    expect(
      userAppearance({
        uiStyle: 'brutal',
        uiPalette: 'petrol',
        uiStrength: 'loud',
      }),
    ).toEqual({ style: 'brutal', palette: 'petrol', strength: 'loud' })
    expect(
      userAppearance({
        uiStyle: 'split',
        uiPalette: 'ink',
        uiStrength: 'full',
      }),
    ).toEqual({ style: 'split', palette: 'ink', strength: 'full' })
  })

  it('falls back to Clean, Teal and Full when signed out or unset', () => {
    expect(userAppearance(undefined)).toEqual(fallback)
    expect(
      userAppearance({ uiStyle: null, uiPalette: null, uiStrength: null }),
    ).toEqual(fallback)
  })

  it('ignores values that are no longer offered', () => {
    expect(
      userAppearance({
        uiStyle: 'retro',
        uiPalette: 'emerald',
        uiStrength: 'max',
      }),
    ).toEqual(fallback)
  })
})

describe('appearanceAttributes', () => {
  it('sets the palette for Clean (Ledger) and both style and palette for Split', () => {
    expect(
      appearanceAttributes({
        style: 'clean',
        palette: 'petrol',
        strength: 'loud',
      }),
    ).toEqual({ 'data-palette': 'petrol' })
    expect(
      appearanceAttributes({
        style: 'split',
        palette: 'ink',
        strength: 'loud',
      }),
    ).toEqual({ 'data-style': 'split', 'data-palette': 'ink' })
  })

  it('sets the style for Brutal, and the strength when Loud', () => {
    expect(
      appearanceAttributes({
        style: 'brutal',
        palette: 'teal',
        strength: 'full',
      }),
    ).toEqual({ 'data-style': 'brutal' })
    expect(
      appearanceAttributes({
        style: 'brutal',
        palette: 'petrol',
        strength: 'loud',
      }),
    ).toEqual({
      'data-style': 'brutal',
      'data-strength': 'loud',
    })
  })
})

describe('appearanceScope', () => {
  it('sets Clean, Split and Full too, to undo a Brutal or Loud page around it', () => {
    expect(
      appearanceScope({
        style: 'clean',
        palette: 'petrol',
        strength: 'loud',
      }),
    ).toEqual({ 'data-style': 'clean', 'data-palette': 'petrol' })
    expect(
      appearanceScope({
        style: 'split',
        palette: 'ink',
        strength: 'loud',
      }),
    ).toEqual({ 'data-style': 'split', 'data-palette': 'ink' })
    expect(
      appearanceScope({
        style: 'brutal',
        palette: 'teal',
        strength: 'full',
      }),
    ).toEqual({
      'data-style': 'brutal',
      'data-strength': 'full',
    })
  })
})

describe('publicAppearance', () => {
  const owner = { uiStyle: 'brutal', uiPalette: 'petrol', uiStrength: 'loud' }

  it("follows the owner's style when set to match", () => {
    expect(publicAppearance('match', owner)).toEqual({
      style: 'brutal',
      palette: 'petrol',
      strength: 'loud',
    })
  })

  it('stays Clean otherwise, or without an owner', () => {
    expect(publicAppearance('clean', owner)).toEqual(fallback)
    expect(publicAppearance('match', undefined)).toEqual(fallback)
  })
})
