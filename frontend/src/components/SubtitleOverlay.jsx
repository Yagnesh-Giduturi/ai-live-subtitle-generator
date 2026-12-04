export default function SubtitleOverlay({ segments, partial, showPartial = true, fontScale = 1 }) {
  const latestFinal = segments.at(-1)?.text || ''
  const visiblePartial = showPartial ? partial : ''
  if (!latestFinal && !visiblePartial) return null
  return <div className="subtitle-overlay" style={{ '--caption-scale': fontScale }} aria-live="polite" aria-atomic="true">
    {latestFinal && <div className="caption-final">{latestFinal}</div>}
    {visiblePartial && <div className="caption-partial">{visiblePartial}<span className="caption-live-label">LIVE</span></div>}
  </div>
}
