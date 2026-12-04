export function formatTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000))
  const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000), milli = ms % 1000
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(milli).padStart(3, '0')}`
}
export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600), m = Math.floor(total % 3600 / 60), s = total % 60
  return h ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
export function shortTimestamp(seconds) { const stamp = formatTime(seconds); return seconds >= 3600 ? stamp.slice(0, 8) : stamp.slice(3, 8) }
export function transcriptText(segments) { return segments.map(s => s.text.trim()).filter(Boolean).join(' ') }
export function toSrt(segments) { return segments.map((s, i) => `${i + 1}\n${formatTime(s.start)} --> ${formatTime(Math.max(s.end, s.start + 0.2))}\n${s.text.trim()}`).join('\n\n') + '\n' }
export function downloadText(filename, content, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url)
}

