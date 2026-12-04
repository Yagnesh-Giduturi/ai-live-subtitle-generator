/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import SubtitleOverlay from '../src/components/SubtitleOverlay.jsx'
import SettingsPanel from '../src/components/SettingsPanel.jsx'
import Dashboard from '../src/pages/Dashboard.jsx'

afterEach(cleanup)

describe('subtitle display', () => {
  it('does not show fabricated captions before speech', () => {
    const { container } = render(<SubtitleOverlay segments={[]} partial="" />)
    expect(container.firstChild).toBeNull()
  })
  it('shows partial and final text with distinct states', () => {
    render(<SubtitleOverlay segments={[{ text: 'Good morning.' }]} partial="Welcome back" />)
    expect(screen.getByText('Good morning.')).toBeTruthy()
    expect(screen.getByText(/Welcome back/)).toBeTruthy()
    expect(screen.getByText('LIVE')).toBeTruthy()
  })
})

describe('settings panel', () => {
  it('is hidden until opened', () => {
    const { container } = render(<SettingsPanel open={false} settings={{ showPartial: true, fontScale: 1 }} />)
    expect(container.firstChild).toBeNull()
  })
  it('renders accessible caption preferences', () => {
    render(<SettingsPanel open onClose={() => {}} settings={{ showPartial: true, fontScale: 1 }} onChange={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy()
    expect(screen.getByLabelText('Live partial captions')).toBeTruthy()
  })
})

describe('dashboard rendering', () => {
  it('renders the application shell, camera preview and transcript', () => {
    render(<Dashboard />)
    expect(screen.getByRole('heading', { name: 'Make every word understood.' })).toBeTruthy()
    expect(screen.getByText('Your camera preview')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Transcript' })).toBeTruthy()
  })
})
