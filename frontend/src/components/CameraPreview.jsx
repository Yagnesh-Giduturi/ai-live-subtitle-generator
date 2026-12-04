import SubtitleOverlay from './SubtitleOverlay.jsx'

export default function CameraPreview({ videoRef, cameraOn, segments, partial, showPartial = true, fontScale = 1 }) {
  return <div className="camera-frame">
    {cameraOn ? <video ref={videoRef} autoPlay playsInline muted /> : <div className="camera-placeholder"><div className="camera-glyph">◉</div><h3>Your camera preview</h3><p>Start your camera to see live captions here.</p></div>}
    <div className="video-top"><span className={`live-pill ${cameraOn ? 'active' : ''}`}><i />{cameraOn ? 'LIVE PREVIEW' : 'CAMERA OFF'}</span><span className="video-label">AI Live Captions</span></div>
    {cameraOn && <SubtitleOverlay segments={segments} partial={partial} showPartial={showPartial} fontScale={fontScale}/>}
  </div>
}

