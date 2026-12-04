import { useEffect, useRef } from 'react'
import { Clock3, Languages, MessageSquareText } from 'lucide-react'
import { shortTimestamp } from '../utils/subtitleUtils.js'
export default function LiveTranscript({ segments, partial, language, status, duration, onClear, canClear }) {
  const endRef = useRef(null)
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [segments, partial])
  return <section className="transcript-card">
    <div className="card-heading"><div><span className="eyebrow">LIVE CAPTIONS</span><h2>Transcript</h2></div><span className={`status-tag ${status}`}>{status === 'listening' ? 'Listening' : status === 'paused' ? 'Paused' : status === 'connecting' ? 'Connecting' : 'Ready'}</span></div>
    <div className="transcript-meta"><span><Languages size={14}/>{language || 'Waiting for speech'}</span><span><MessageSquareText size={14}/>{segments.length} finalized</span><span><Clock3 size={14}/>{duration}</span>{onClear && <button className="clear-transcript" disabled={!canClear || !segments.length} onClick={onClear}>Clear</button>}</div>
    <div className="transcript-list">
      {!segments.length && !partial && <div className="empty-transcript"><span className="empty-icon"><MessageSquareText size={20}/></span><strong>Your transcript will appear here</strong><p>Start listening and speak naturally. Captions are translated to English.</p></div>}
      {segments.map((s, i) => <article className="transcript-row" key={s.id || `${s.start}-${i}`}><span className="time"><Clock3 size={12}/>{shortTimestamp(s.start)}</span><p>{s.text}</p>{s.confidence != null && s.confidence < .35 && <span className="uncertain" title="Low model confidence">Review</span>}</article>)}
      {partial && <article className="transcript-row partial-row"><span className="time">LIVE</span><p>{partial}<span className="typing-dot"/></p></article>}
      <div ref={endRef}/>
    </div>
    <div className="transcript-foot"><span><i className="secure-dot"/>Audio is processed live and not stored</span><span>English output</span></div>
  </section>
}

