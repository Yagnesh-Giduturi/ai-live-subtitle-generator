import { useCallback, useEffect, useRef, useState } from 'react'
export function useCamera() {
  const videoRef = useRef(null), streamRef = useRef(null)
  const [cameras, setCameras] = useState([]), [cameraId, setCameraId] = useState(''), [cameraError, setCameraError] = useState(''), [cameraOn, setCameraOn] = useState(false)
  const refresh = useCallback(async () => { const d = await navigator.mediaDevices.enumerateDevices(); const list = d.filter(x => x.kind === 'videoinput'); setCameras(list); setCameraId(current => current || list[0]?.deviceId || '') }, [])
  const stop = useCallback(() => { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; if (videoRef.current) videoRef.current.srcObject = null; setCameraOn(false) }, [])
  useEffect(() => { if (cameraOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current }, [cameraOn])
  const start = useCallback(async () => { stop(); setCameraError(''); try { const stream = await navigator.mediaDevices.getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId }, width: { ideal: 1280 }, height: { ideal: 720 } } : true }); streamRef.current = stream; stream.getVideoTracks()[0]?.addEventListener('ended', () => { setCameraOn(false); setCameraError('The selected camera disconnected.') }, { once: true }); if (videoRef.current) videoRef.current.srcObject = stream; setCameraOn(true); await refresh() } catch (e) { setCameraError(e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow access in your browser settings.' : e.name === 'NotFoundError' ? 'No camera is available. Connect a camera and try again.' : `Could not start camera: ${e.message}`) } }, [cameraId, refresh, stop])
  useEffect(() => { const track = streamRef.current?.getVideoTracks()[0]; if (cameraOn && cameraId && track?.getSettings().deviceId !== cameraId) start() }, [cameraId, cameraOn, start])
  useEffect(() => { if (navigator.mediaDevices?.enumerateDevices) refresh(); navigator.mediaDevices?.addEventListener?.('devicechange', refresh); return () => { stop(); navigator.mediaDevices?.removeEventListener?.('devicechange', refresh) } }, [refresh, stop])
  return { videoRef, cameras, cameraId, setCameraId, cameraError, clearError: () => setCameraError(''), cameraOn, start, stop }
}

