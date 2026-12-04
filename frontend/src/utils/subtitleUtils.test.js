import { describe, expect, it } from 'vitest'
import { formatDuration, formatTime, shortTimestamp, toSrt, transcriptText } from './subtitleUtils.js'

describe('subtitle exports', () => {
  const segments = [
    { start: 1, end: 4, text: 'Welcome to class.' },
    { start: 4.25, end: 7, text: 'Let us begin.' },
  ]
  it('formats real timeline values as SRT timecodes', () => expect(formatTime(1.234)).toBe('00:00:01,234'))
  it('exports sequential SRT blocks with timestamps', () => {
    expect(toSrt(segments)).toBe('1\n00:00:01,000 --> 00:00:04,000\nWelcome to class.\n\n2\n00:00:04,250 --> 00:00:07,000\nLet us begin.\n')
  })
  it('creates a readable transcript', () => expect(transcriptText(segments)).toBe('Welcome to class. Let us begin.'))
  it('keeps duration and transcript timestamps correct for long sessions', () => {
    expect(formatDuration(3661)).toBe('01:01:01')
    expect(shortTimestamp(3661)).toBe('01:01:01')
  })
})

