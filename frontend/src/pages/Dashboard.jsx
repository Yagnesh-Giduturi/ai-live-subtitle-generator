import { useCallback, useMemo, useState } from 'react'
import { Captions, Download, Headphones, Settings, ShieldCheck, Sparkles, Subtitles } from 'lucide-react'
import { useCamera } from '../hooks/useCamera.js'
import { useMicrophone } from '../hooks/useMicrophone.js'
import { useWebSocket } from '../hooks/useWebSocket.js'
import { downloadText, formatDuration, toSrt, transcriptText } from '../utils/subtitleUtils.js'
import CameraPreview from '../components/CameraPreview.jsx'
import CameraControls from '../components/CameraControls.jsx'
import AudioControls from '../components/AudioControls.jsx'
import LiveTranscript from '../components/LiveTranscript.jsx'
import LanguageIndicator from '../components/LanguageIndicator.jsx'
import StatusIndicator from '../components/StatusIndicator.jsx'
import SettingsPanel from '../components/SettingsPanel.jsx'

export default function Dashboard() {
  const [segments, setSegments] = useState([]), [partial, setPartial] = useState(''), [language, setLanguage] = useState(''), [error, setError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [captionSettings, setCaptionSettings] = useState({ showPartial: true, fontScale: 1 })
  const onEvent = useCallback(e => {
    if (e.type === 'subtitle') { setSegments(prev => [...prev, e.segment]); setPartial(''); setLanguage(e.language || '') }
    if (e.type === 'partial') { setPartial(e.segment.text); setLanguage(e.language || '') }
    if (e.type === 'error') setError(e.message)
    if (e.type === 'warning') setError(e.message)
  }, [])
  const onBrowserCaption = useCallback(segment => {
    setSegments(prev => [...prev, segment]); setPartial(''); setLanguage(segment.language || 'en')
  }, [])
  const onBrowserPartial = useCallback(text => setPartial(text), [])
  const ws = useWebSocket(onEvent), camera = useCamera()
  const mic = useMicrophone({ send: ws.send, connect: ws.connect, close: ws.close, onError: setError, onCaption: onBrowserCaption, onPartial: onBrowserPartial })
  const browserActive = mic.mode === 'browser' && (mic.status === 'listening' || mic.status === 'paused')
  const transcript = useMemo(() => transcriptText(segments), [segments])
  const clearTranscript = () => {
    if (mic.status !== 'idle' || !window.confirm('Clear all captions from this session? This cannot be undone.')) return
    setSegments([]); setPartial(''); setLanguage(''); mic.resetElapsed()
  }
  const download = ext => downloadText(`live-captions-${new Date().toISOString().slice(0,10)}.${ext}`, ext === 'srt' ? toSrt(segments) : transcript, ext === 'srt' ? 'application/x-subrip' : 'text/plain')
  return <main className="app-shell" id="dashboard">
    <header className="topbar"><div className="brand"><span className="brand-icon"><Captions size={21}/></span><span>AI Live Subtitle<span className="brand-light"> Generator</span><small>REAL-TIME CAPTIONS</small></span></div><nav><a className="nav-active" href="#dashboard">Dashboard</a><button className="nav-button" onClick={() => setSettingsOpen(true)}><Settings size={13}/>Settings</button><a href="#about">About</a></nav><div className="top-right"><StatusIndicator state={browserActive ? 'browser' : ws.state}/><div className="avatar">AI</div></div></header>
    <section className="welcome"><div><div className="eyebrow"><Sparkles size={14}/> REAL-TIME ACCESSIBILITY</div><h1>Make every word <span>understood.</span></h1><p>Live English captions for conversations, classes and meetings.</p></div><div className="privacy"><ShieldCheck size={17}/><span><b>{browserActive ? 'Browser speech fallback' : 'Private by design'}</b><small>{browserActive ? 'Audio handled by your browser speech service' : 'Audio isn’t stored'}</small></span></div></section>
    {error && <div className="error-banner"><span>{error}</span><button onClick={()=>setError('')} aria-label="Dismiss">×</button></div>}
    {camera.cameraError && <div className="error-banner"><span>{camera.cameraError}</span><button onClick={()=>camera.clearError()} aria-label="Dismiss">×</button></div>}
    <section className="workspace-grid"><div className="left-column"><CameraPreview videoRef={camera.videoRef} cameraOn={camera.cameraOn} segments={segments} partial={partial} showPartial={captionSettings.showPartial} fontScale={captionSettings.fontScale}/><div className="device-card"><div className="device-heading"><div><span className="eyebrow">YOUR SETUP</span><h2>Devices & controls</h2></div><span className="ready-badge"><i/>Ready</span></div><div className="device-actions"><CameraControls {...camera}/><div className="divider"/><AudioControls status={mic.status} mode={mic.mode} level={mic.level} onStart={mic.start} onPause={mic.pause} onResume={mic.resume} onStop={mic.stop}/></div><div className="device-selectors">{mic.microphones.length>1 && <label>Microphone<select disabled={mic.status!=='idle'} value={mic.micId} onChange={e=>mic.setMicId(e.target.value)}>{mic.microphones.map((m,i)=><option key={m.deviceId} value={m.deviceId}>{m.label||`Microphone ${i+1}`}</option>)}</select></label>}<LanguageIndicator language={language}/></div></div></div><div className="right-column"><LiveTranscript segments={segments} partial={partial} language={language} status={mic.status} duration={formatDuration(mic.elapsed)} onClear={clearTranscript} canClear={mic.status==='idle'}/><div className="download-card"><div className="download-head"><span className="download-icon"><Download size={17}/></span><div><strong>Export transcript</strong><small>Save a copy of your session</small></div></div><div className="export-buttons"><button className="btn export" disabled={!segments.length} onClick={()=>download('txt')}>Download .TXT</button><button className="btn export" disabled={!segments.length} onClick={()=>download('srt')}>Download .SRT</button></div></div><div className="tip-card"><Headphones size={17}/><p><b>Tip for clearer captions</b><br/>{browserActive ? 'Browser captions use your browser’s speech service and its selected microphone.' : 'Use headphones or a microphone close to your voice for the best results.'}</p></div></div></section>
    <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={captionSettings} onChange={setCaptionSettings}/>
    <footer id="about"><span><Subtitles size={15}/> AI Live Subtitle Generator <span className="footer-sep">•</span> Accessible conversations for everyone</span><span>English captions · Multilingual speech input</span></footer>
  </main>
}

