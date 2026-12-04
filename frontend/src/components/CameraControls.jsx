import { Camera, CameraOff } from 'lucide-react'
export default function CameraControls({ cameras, cameraId, setCameraId, cameraOn, start, stop }) {
  return <div className="camera-controls">{cameras.length > 1 && <select aria-label="Select camera" value={cameraId} onChange={e => setCameraId(e.target.value)}>{cameras.map((c,i)=><option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${i+1}`}</option>)}</select>}{cameraOn ? <button className="btn soft" onClick={stop}><CameraOff size={16}/>Stop camera</button> : <button className="btn soft" onClick={start}><Camera size={16}/>Start camera</button>}</div>
}

