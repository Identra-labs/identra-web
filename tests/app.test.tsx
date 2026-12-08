// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../src/App'
import input from './demo-claims.json'

afterEach(() => {
  cleanup()
  location.hash = ''
  vi.unstubAllGlobals()
})

it('shows the empty state and explains invalid JSON', async () => {
  render(<App />)
  screen.getByText(/Paste or upload/)
  fireEvent.change(screen.getByLabelText('Presentation JSON'), { target: { value: '{' } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify presentation' }))
  expect(await screen.findByText('Enter valid JSON.')).toBeTruthy()
})

it('loads claim controls and keeps generation local', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<App />)
  fireEvent.click(screen.getByRole('link', { name: 'Build presentation' }))
  screen.getByText(/Nothing leaves your browser/)
  fireEvent.change(screen.getByLabelText('Claims JSON'), { target: { value: JSON.stringify(input.claims) } })
  fireEvent.click(screen.getByRole('button', { name: 'Read claims' }))
  expect(screen.getAllByRole('checkbox')).toHaveLength(5)
  expect(fetch).not.toHaveBeenCalled()
})
